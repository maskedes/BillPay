import { NextRequest, NextResponse } from 'next/server';
import {
  isRealtimeKitConfigured,
  createMeeting,
  addParticipant,
  REALTIMEKIT_BASE_URI,
} from '@/lib/realtimekit';

/**
 * POST /api/realtimekit/start
 *
 * Creates a new RealtimeKit meeting and adds the host as a livestream_host participant.
 * Returns { enabled, meetingId, token, baseURI } so the client can join the meeting.
 *
 * Body: { title?: string, uid?: string }
 */
export async function POST(req: NextRequest) {
  if (!isRealtimeKitConfigured()) {
    return NextResponse.json(
      { enabled: false, reason: 'RealtimeKit is not configured.' },
      { status: 200 },
    );
  }

  try {
    const body = await req.json().catch(() => ({}));
    const title = body.title || 'Lumina Live';
    const uid = body.uid || `host-${Date.now()}`;

    // 1. Create the meeting room
    const meeting = await createMeeting(title);

    // 2. Add the host as a livestream_host participant
    const hostParticipant = await addParticipant(meeting.id, {
      name: title,
      presetName: 'livestream_host',
      participantId: `host-${uid}-${Date.now()}`,
    });

    return NextResponse.json({
      enabled: true,
      meetingId: meeting.id,
      token: hostParticipant.token,
      baseURI: REALTIMEKIT_BASE_URI,
    });
  } catch (err: any) {
    console.error('RealtimeKit /start error:', err);
    return NextResponse.json(
      { enabled: false, reason: err.message || 'Failed to start RealtimeKit meeting.' },
      { status: 200 },
    );
  }
}
