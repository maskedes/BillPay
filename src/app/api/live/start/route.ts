import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import {
  isCloudflareLiveConfigured,
  createLiveInput,
  buildHlsUrl,
} from '@/lib/cloudflareStream';

/**
 * POST /api/live/start
 * Creates a Cloudflare Stream live input and registers the live session.
 *
 * Body: { title?: string, recording?: boolean }
 * If Cloudflare is not configured, returns { enabled: false } so the client
 * can fall back to the built-in PeerJS broadcaster.
 */
export async function POST(req: Request) {
  try {
    const { title, recording } = await req.json().catch(() => ({}));
    const safeTitle = (title as string)?.trim?.() || 'Live Stream';

    // Cloudflare not configured -> signal the client to use PeerJS fallback.
    // (Checked first so the graceful fallback never depends on secrets.)
    if (!isCloudflareLiveConfigured()) {
      return NextResponse.json({
        enabled: false,
        reason: 'Cloudflare Stream is not configured. Falling back to PeerJS.',
      });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Authenticate (optional — guests may stream as anonymous)
    const authHeader = req.headers.get('authorization');
    let userId: string | null = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      const { data } = await supabaseAdmin.auth.getUser(token);
      userId = data.user?.id ?? null;
    }

    const liveInput = await createLiveInput({
      title: safeTitle,
      recording: Boolean(recording),
    });
    if (!liveInput.whipUrl) {
      throw new Error('Cloudflare returned a live input without a WHIP endpoint.');
    }

    // Register the session so it shows up in the live banner instantly.
    const { data: session, error: sessionError } = await supabaseAdmin
      .from('live_sessions')
      .insert({
        user_id: userId,
        stream_key: liveInput.uid,
        title: safeTitle,
        provider: 'cloudflare',
        playback_url: liveInput.hlsUrl || buildHlsUrl(liveInput.uid),
        is_live: true,
        viewer_count: 0,
      })
      .select('id')
      .single();

    if (sessionError || !session) {
      throw new Error(sessionError?.message || 'Failed to register live session');
    }

    return NextResponse.json({
      enabled: true,
      uid: liveInput.uid,
      whipUrl: liveInput.whipUrl,
      hlsUrl: liveInput.hlsUrl,
      rtmpsUrl: liveInput.rtmpsUrl,
      rtmpsKey: liveInput.rtmpsKey,
      sessionId: session.id,
      title: safeTitle,
    });
  } catch (err: any) {
    console.error('POST /api/live/start failed:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to start live stream' },
      { status: 500 }
    );
  }
}
