import { NextRequest, NextResponse } from 'next/server';
import {
  isRealtimeKitConfigured,
  addParticipant,
  REALTIMEKIT_BASE_URI,
} from '@/lib/realtimekit';

/**
 * POST /api/realtimekit/join
 *
 * Adds a viewer to an existing RealtimeKit meeting as a livestream_viewer participant.
 * Returns { enabled, token, baseURI } so the client can join the meeting.
 *
 * Body: { meetingId: string, name?: string, viewerId?: string }
 */
export async function POST(req: NextRequest) {
  if (!isRealtimeKitConfigured()) {
    return NextResponse.json(
      { enabled: false, reason: 'RealtimeKit is not configured.' },
      { status: 200 },
    );
  }

  try {
    const { meetingId, name, viewerId } = await req.json();

    if (!meetingId) {
      return NextResponse.json(
        { enabled: false, reason: 'meetingId is required.' },
        { status: 400 },
      );
    }

    const participant = await addParticipant(meetingId, {
      name: name || 'Viewer',
      presetName: 'livestream_viewer',
      participantId: viewerId || `viewer-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    });

    return NextResponse.json({
      enabled: true,
      token: participant.token,
      baseURI: REALTIMEKIT_BASE_URI,
    });
  } catch (err: any) {
    console.error('RealtimeKit /join error:', err);
    return NextResponse.json(
      { enabled: false, reason: err.message || 'Failed to join RealtimeKit meeting.' },
      { status: 200 },
    );
  }
}
