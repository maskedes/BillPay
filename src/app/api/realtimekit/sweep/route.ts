import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  isRealtimeKitConfigured,
  getMeetingStatus,
} from '@/lib/realtimekit';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

/**
 * POST /api/realtimekit/sweep
 *
 * Server-side sweep that checks all active 'realtimekit' sessions against the
 * RealtimeKit API. If a meeting is INACTIVE or missing, the session row is
 * deleted from the database. This replaces the need for Cloudflare webhooks.
 *
 * Can be called by:
 *  - A Cloudflare Cron Worker (every 30s)
 *  - Supabase pg_cron via Edge Function
 *  - The LiveBanner client component periodically
 *
 * Returns { swept: number, sessions: string[] } for observability.
 */
export async function POST(_req: NextRequest) {
  // Allow both POST (from cron) and GET (from client polling)
  return handleSweep();
}

export async function GET() {
  return handleSweep();
}

async function handleSweep() {
  if (!isRealtimeKitConfigured()) {
    return NextResponse.json({ error: 'RealtimeKit not configured' }, { status: 503 });
  }

  if (!supabaseServiceKey) {
    return NextResponse.json(
      { error: 'SUPABASE_SERVICE_ROLE_KEY is required for sweep' },
      { status: 503 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    // 1. Fetch all active realtimekit sessions
    const { data: sessions, error } = await supabase
      .from('live_sessions')
      .select('id, stream_key, title, user_id')
      .eq('provider', 'realtimekit')
      .eq('is_live', true);

    if (error) {
      console.error('Sweep: failed to fetch sessions:', error.message);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!sessions || sessions.length === 0) {
      return NextResponse.json({ swept: 0, sessions: [] });
    }

    const staleSessionIds: string[] = [];

    // 2. For each session, check if the RealtimeKit meeting is still ACTIVE
    //    (stream_key stores the meetingId)
    for (const session of sessions) {
      try {
        const meetingId = session.stream_key;
        const status = await getMeetingStatus(meetingId);

        if (!status || status !== 'ACTIVE') {
          staleSessionIds.push(session.id);
        }
      } catch (err: any) {
        // If the API call fails (meeting deleted, network error), treat as stale
        console.warn(
          `Sweep: could not check meeting ${session.stream_key}:`,
          err?.message,
        );
        staleSessionIds.push(session.id);
      }
    }

    // 3. Delete stale sessions from the database
    if (staleSessionIds.length > 0) {
      const { error: deleteError } = await supabase
        .from('live_sessions')
        .delete()
        .in('id', staleSessionIds);

      if (deleteError) {
        console.error('Sweep: failed to delete stale sessions:', deleteError.message);
      } else {
        console.log(`Sweep: cleaned up ${staleSessionIds.length} stale session(s)`);
      }
    }

    return NextResponse.json({
      swept: staleSessionIds.length,
      totalChecked: sessions.length,
      sessions: staleSessionIds,
    });
  } catch (err: any) {
    console.error('Sweep error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
