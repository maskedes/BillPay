import { NextRequest, NextResponse } from 'next/server';
import { isRealtimeKitConfigured, endMeeting } from '@/lib/realtimekit';

/**
 * POST /api/realtimekit/stop
 *
 * Ends (deactivates) a RealtimeKit meeting.
 *
 * Body: { meetingId: string }
 */
export async function POST(req: NextRequest) {
  if (!isRealtimeKitConfigured()) {
    return NextResponse.json({ ok: false, reason: 'RealtimeKit is not configured.' });
  }

  try {
    const { meetingId } = await req.json();
    if (!meetingId) {
      return NextResponse.json({ ok: false, reason: 'meetingId is required.' }, { status: 400 });
    }

    await endMeeting(meetingId);
    return NextResponse.json({ ok: true });
  } catch (err: any) {
    console.error('RealtimeKit /stop error:', err);
    return NextResponse.json({ ok: false, reason: err.message });
  }
}
