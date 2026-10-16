// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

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
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatDuration(totalSeconds: number | null): string {
  if (!totalSeconds || totalSeconds <= 0) return "";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.round(totalSeconds % 60)
    .toString()
    .padStart(2, "0");
  return `${m}:${s}`;
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }

  try {
    const SITE_URL = (Deno.env.get("SITE_URL") || Deno.env.get("NEXT_PUBLIC_SITE_URL") || "https://lumina.qd.je").replace(/\/$/, "");
    const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") || "";
    const CHANNEL_ID = Deno.env.get("TELEGRAM_CHANNEL_ID") || "";
    const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const MAX_POSTS_PER_RUN = Number(Deno.env.get("TELEGRAM_MAX_POSTS") || 5);

    if (!supabaseUrl || !serviceKey) {
      return new Response(JSON.stringify({ error: "Missing Supabase env vars" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }
    if (!BOT_TOKEN || !CHANNEL_ID) {
      return new Response(JSON.stringify({ error: "Missing Telegram env vars" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const url = new URL(req.url);
    const authOk = (() => {
      if (!CRON_SECRET) return true;
      const header = req.headers.get("authorization") || "";
      if (header === `Bearer ${CRON_SECRET}`) return true;
      if (url.searchParams.get("secret") === CRON_SECRET) return true;
      return false;
    })();

    if (!authOk) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceKey);

    const tg = async (method: string, payload: Record<string, unknown>) => {
      const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: CHANNEL_ID, ...payload }),
      });
      const data = await res.json().catch(() => ({}));
      return { ok: res.ok && (data as any)?.ok !== false, data };
    };

    const postVideo = async (video: VideoRow) => {
      const title = (video.caption || "Untitled Video").trim() || "Untitled Video";
      const pageUrl = `${SITE_URL}/video/${video.id}`;
      const views = video.views_count ?? 0;
      const dur = formatDuration(video.duration);
      const meta = [`👁 ${views} views`, dur ? `⏱ ${dur}` : ""].filter(Boolean).join(" · ");
      const caption = `🎬 <b>${esc(title.slice(0, 120))}</b>\n\n${meta}\n\nWatch free in HD 👇`.slice(0, 1000);
      const keyboard = { inline_keyboard: [[{ text: "▶ Watch Now", url: pageUrl }]] };

      let messageId: number | null = null;
      let posted = false;

      if (video.thumbnail_url) {
        const photo = await tg("sendPhoto", {
          photo: video.thumbnail_url,
          caption,
          parse_mode: "HTML",
          reply_markup: keyboard,
        });
        if (photo.ok) {
          posted = true;
          messageId = (photo.data as any)?.result?.message_id ?? null;
        }
      }

      if (!posted) {
        const text = await tg("sendMessage", {
          text: `${caption}\n${pageUrl}`,
          parse_mode: "HTML",
          reply_markup: keyboard,
          disable_web_page_preview: false,
        });
        if (text.ok) {
          posted = true;
          messageId = (text.data as any)?.result?.message_id ?? null;
        } else {
          return { posted: false, error: text.data };
        }
      }

      const { error: logError } = await supabase
        .from("telegram_posts")
        .upsert({ video_id: video.id, message_id: messageId }, { onConflict: "video_id" });

      return {
        posted: true,
        message_id: messageId,
        logError: logError?.message ?? null,
      };
    };

    const fetchUnposted = async (sinceIso: string, limit: number) => {
      const { data: recent, error } = await supabase
        .from("videos")
        .select("id, caption, thumbnail_url, views_count, duration, is_premium, created_at")
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: true })
        .limit(50);

      if (error || !recent?.length) return { videos: [] as VideoRow[], error: error?.message ?? null };

      const ids = recent.map((v) => v.id);
      const { data: posted } = await supabase.from("telegram_posts").select("video_id").in("video_id", ids);
      const postedIds = new Set((posted || []).map((p) => p.video_id));

      return {
        videos: (recent as VideoRow[]).filter((v) => !postedIds.has(v.id)).slice(0, limit),
        error: null,
      };
    };

    if (req.method === "GET") {
      const since = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
      const { videos, error } = await fetchUnposted(since, MAX_POSTS_PER_RUN);
      if (error) return new Response(JSON.stringify({ error }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

      const results = [];
      for (const video of videos) {
        const r = await postVideo(video);
        results.push({ id: video.id, ...r });
      }
      return new Response(JSON.stringify({ checked_since: since, posted: results.length, results }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (req.method === "POST") {
      let videoId = url.searchParams.get("videoId") || "";
      try {
        const body = await req.json();
        if (body?.videoId) videoId = String(body.videoId);
        if (body?.record?.id) videoId = String(body.record.id);
      } catch {}

      if (!videoId) {
        return new Response(JSON.stringify({ error: "videoId missing" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: already } = await supabase.from("telegram_posts").select("video_id").eq("video_id", videoId).maybeSingle();
      if (already) {
        return new Response(JSON.stringify({ skipped: true, reason: "already posted" }), {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: video, error } = await supabase
        .from("videos")
        .select("id, caption, thumbnail_url, views_count, duration, is_premium, created_at")
        .eq("id", videoId)
        .single();

      if (error || !video) {
        return new Response(JSON.stringify({ error: "video not found" }), {
          status: 404,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const result = await postVideo(video as VideoRow);
      return new Response(JSON.stringify({ id: videoId, ...result }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error?.message || "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
