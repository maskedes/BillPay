import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { postToX, postToBluesky } from '@/lib/socialPost';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://lumina.qd.je').replace(/\/$/, '');
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const CHANNEL_ID = process.env.TELEGRAM_CHANNEL_ID || '';
const CRON_SECRET = process.env.CRON_SECRET || '';

const MAX_POSTS_PER_RUN = 5;

interface VideoRow {
  id: string;
  caption: string | null;
  thumbnail_url: string | null;
  views_count: number | null;
  duration: number | null;
  is_premium: boolean | null;
  created_at: string;
}

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function formatDuration(totalSeconds: number | null): string {
  if (!totalSeconds || totalSeconds <= 0) return '';
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

function authorized(request: NextRequest): boolean {
  if (!CRON_SECRET) return true; // open only when no secret configured
  const header = request.headers.get('authorization') || '';
  if (header === `Bearer ${CRON_SECRET}`) return true;
  return request.nextUrl.searchParams.get('secret') === CRON_SECRET;
}

function getAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY!;
  return createClient(url, key);
}

async function tg(method: string, payload: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: CHANNEL_ID, ...payload }),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && (data as { ok?: boolean }).ok !== false, data };
}

async function postVideo(supabase: ReturnType<typeof getAdmin>, video: VideoRow) {
  const title = (video.caption || 'Untitled Video').trim() || 'Untitled Video';
  const pageUrl = `${SITE_URL}/video/${video.id}`;
  const views = video.views_count ?? 0;
  const dur = formatDuration(video.duration);
  const meta = [`👁 ${views} views`, dur ? `⏱ ${dur}` : ''].filter(Boolean).join(' · ');
  const caption = `🎬 <b>${esc(title.slice(0, 120))}</b>\n\n${meta}\n\nWatch free in HD 👇`.slice(0, 1000);
  const keyboard = { inline_keyboard: [[{ text: '▶ Watch Now', url: pageUrl }]] };

  let messageId: number | null = null;
  let posted = false;

  // Prefer a photo post when a thumbnail exists; fall back to text.
  if (video.thumbnail_url) {
    const photo = await tg('sendPhoto', {
      photo: video.thumbnail_url,
      caption,
      parse_mode: 'HTML',
      reply_markup: keyboard,
    });
    if (photo.ok) {
      posted = true;
      messageId = (photo.data as { result?: { message_id?: number } })?.result?.message_id ?? null;
    }
  }

  if (!posted) {
    const text = await tg('sendMessage', {
      text: `${caption}\n${pageUrl}`,
      parse_mode: 'HTML',
      reply_markup: keyboard,
      disable_web_page_preview: false,
    });
    if (text.ok) {
      posted = true;
      messageId = (text.data as { result?: { message_id?: number } })?.result?.message_id ?? null;
    } else {
      return { posted: false, error: text.data };
    }
  }

  const { error: logError } = await supabase
    .from('telegram_posts')
    .upsert({ video_id: video.id, message_id: messageId }, { onConflict: 'video_id' });

  // Cross-post to X + Bluesky (best-effort; skipped silently when unconfigured).
  const social = { title, pageUrl, meta, thumbnailUrl: video.thumbnail_url };
  const [x, bsky] = await Promise.all([postToX(social), postToBluesky(social)]);

  return {
    posted: true,
    message_id: messageId,
    logError: logError?.message ?? null,
    x: x.ok ? 'posted' : x.error ?? 'skipped',
    bluesky: bsky.ok ? 'posted' : bsky.error ?? 'skipped',
  };
}

async function fetchUnposted(supabase: ReturnType<typeof getAdmin>, sinceIso: string, limit: number) {
  // Videos created since `sinceIso`, excluding ones already posted.
  const { data: recent, error } = await supabase
    .from('videos')
    .select('id, caption, thumbnail_url, views_count, duration, is_premium, created_at')
    .gte('created_at', sinceIso)
    .order('created_at', { ascending: true })
    .limit(50);

  if (error || !recent?.length) return { videos: [] as VideoRow[], error: error?.message ?? null };

  const ids = recent.map((v) => v.id);
  const { data: posted } = await supabase.from('telegram_posts').select('video_id').in('video_id', ids);
  const postedIds = new Set((posted || []).map((p) => p.video_id));

  return {
    videos: (recent as VideoRow[]).filter((v) => !postedIds.has(v.id)).slice(0, limit),
    error: null,
  };
}

/**
 * GET  — daily digest: posts up to MAX_POSTS_PER_RUN unposted videos
 *        from the last ~26h. Wired to Vercel Cron.
 * POST — single video: { "videoId": "<uuid>" }. Used by an optional
 *        Supabase DB webhook for instant posts on upload.
 * Auth: `Authorization: Bearer <CRON_SECRET>` or `?secret=<CRON_SECRET>`
 *       (open only if CRON_SECRET is unset).
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!BOT_TOKEN || !CHANNEL_ID) {
    return NextResponse.json(
      { error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID missing' },
      { status: 500 }
    );
  }

  const supabase = getAdmin();
  const since = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
  const { videos, error } = await fetchUnposted(supabase, since, MAX_POSTS_PER_RUN);
  if (error) return NextResponse.json({ error }, { status: 500 });

  const results = [];
  for (const video of videos) {
    // eslint-disable-next-line no-await-in-loop
    const r = await postVideo(supabase, video);
    results.push({ id: video.id, ...r });
  }

  return NextResponse.json({ checked_since: since, posted: results.length, results });
}

export async function POST(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }
  if (!BOT_TOKEN || !CHANNEL_ID) {
    return NextResponse.json(
      { error: 'TELEGRAM_BOT_TOKEN or TELEGRAM_CHANNEL_ID missing' },
      { status: 500 }
    );
  }

  let videoId = request.nextUrl.searchParams.get('videoId') || '';
  try {
    const body = await request.json();
    if (body?.videoId) videoId = String(body.videoId);
    // Supabase DB webhooks send { record: {...} }
    if (body?.record?.id) videoId = String(body.record.id);
  } catch {
    // ignore invalid JSON
  }
  if (!videoId) return NextResponse.json({ error: 'videoId missing' }, { status: 400 });

  const supabase = getAdmin();
  const { data: already } = await supabase
    .from('telegram_posts')
    .select('video_id')
    .eq('video_id', videoId)
    .maybeSingle();
  if (already) return NextResponse.json({ skipped: true, reason: 'already posted' });

  const { data: video, error } = await supabase
    .from('videos')
    .select('id, caption, thumbnail_url, views_count, duration, is_premium, created_at')
    .eq('id', videoId)
    .single();
  if (error || !video) return NextResponse.json({ error: 'video not found' }, { status: 404 });

  const result = await postVideo(supabase, video as VideoRow);
  return NextResponse.json({ id: videoId, ...result });
}
