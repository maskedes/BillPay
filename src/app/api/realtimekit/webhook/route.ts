import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';

/**
 * POST /api/realtimekit/webhook
 *
 * Receives RealtimeKit webhook events from Cloudflare and updates the
 * database accordingly. This is the primary mechanism for keeping
 * live_sessions in sync when meetings end on Cloudflare's side.
 *
 * Events handled:
 *  - meeting.ended        → delete the session from live_sessions
 *  - meeting.participantLeft → update viewer_count
 *  - meeting.started      → mark session as live (if it exists)
 *
 * Cloudflare RealtimeKit sends a JSON body like:
 * {
 *   "event": "meeting.ended",
 *   "data": { "id": "meeting-id", ... }
 * }
 *
 * OR (some versions send the event in a "type" field):
 * {
 *   "type": "meeting.ended",
 *   "payload": { ... }
 * }
 */
export async function POST(req: NextRequest) {
  if (!supabaseServiceKey) {
    console.error('Webhook: SUPABASE_SERVICE_ROLE_KEY not configured');
    return NextResponse.json({ ok: false }, { status: 500 });
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey);

  try {
    const body = await req.json();

    // RealtimeKit webhook payload — the event type can be in `event` or `type`
    const eventType = body.event || body.type || body.action;
    const data = body.data || body.payload || body;

    // Meeting ID can be in data.id, data.meetingId, or data.meeting_id
    const meetingId =
      data?.id ||
      data?.meetingId ||
      data?.meeting_id ||
      body?.meetingId ||
      body?.meeting_id;

    console.log(`Webhook received: ${eventType}`, meetingId ? `(meeting: ${meetingId})` : '');

    if (!eventType) {
      console.warn('Webhook: no event type in payload', JSON.stringify(body).slice(0, 200));
      return NextResponse.json({ ok: true, ignored: true });
    }

    // ---- meeting.ended → delete the session ----
    if (eventType === 'meeting.ended' && meetingId) {
      const { data: session, error: findErr } = await supabase
        .from('live_sessions')
        .select('id, title')
        .eq('stream_key', meetingId)
        .eq('provider', 'realtimekit')
        .single();

      if (findErr || !session) {
        console.log(`Webhook: no session found for meeting ${meetingId} (already cleaned up)`);
        return NextResponse.json({ ok: true });
      }

      const { error: delErr } = await supabase
        .from('live_sessions')
        .delete()
        .eq('id', session.id);

      if (delErr) {
        console.error(`Webhook: failed to delete session ${session.id}:`, delErr.message);
        return NextResponse.json({ ok: false, error: delErr.message }, { status: 500 });
      }

      console.log(`Webhook: deleted session "${session.title}" (${session.id}) for ended meeting ${meetingId}`);
      return NextResponse.json({ ok: true, action: 'session_deleted', sessionId: session.id });
    }

    // ---- meeting.participantLeft → update viewer count ----
    if (eventType === 'meeting.participantLeft' && meetingId) {
      const { data: session } = await supabase
        .from('live_sessions')
        .select('id, viewer_count')
        .eq('stream_key', meetingId)
        .eq('provider', 'realtimekit')
        .single();

      if (session) {
        const newCount = Math.max(0, (session.viewer_count || 0) - 1);
        await supabase
          .from('live_sessions')
          .update({ viewer_count: newCount })
          .eq('id', session.id);
      }

      return NextResponse.json({ ok: true, action: 'viewer_decremented' });
    }

    // ---- meeting.participantJoined → update viewer count ----
    if (eventType === 'meeting.participantJoined' && meetingId) {
      const { data: session } = await supabase
        .from('live_sessions')
        .select('id, viewer_count')
        .eq('stream_key', meetingId)
        .eq('provider', 'realtimekit')
        .single();

      if (session) {
        const newCount = (session.viewer_count || 0) + 1;
        await supabase
          .from('live_sessions')
          .update({ viewer_count: newCount })
          .eq('id', session.id);
      }

      return NextResponse.json({ ok: true, action: 'viewer_incremented' });
    }

    // ---- meeting.started → ensure session is marked live ----
    if (eventType === 'meeting.started' && meetingId) {
      await supabase
        .from('live_sessions')
        .update({ is_live: true, last_heartbeat: new Date().toISOString() })
        .eq('stream_key', meetingId)
        .eq('provider', 'realtimekit');

      return NextResponse.json({ ok: true, action: 'session_confirmed' });
    }

    // Unhandled event type — still return 200 so Cloudflare doesn't retry
    console.log(`Webhook: unhandled event type: ${eventType}`);
    return NextResponse.json({ ok: true, ignored: true });
  } catch (err: any) {
    console.error('Webhook error:', err);
    // Always return 200 to prevent Cloudflare from retrying
    return NextResponse.json({ ok: true, error: err.message });
  }
}
