import { NextRequest, NextResponse } from 'next/server';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const INTERNAL_SECRET = process.env.R2_MANAGER_INTERNAL_SECRET || 'LUMINA_INTERNAL_SYNC_SECRET_2026';

/**
 * POST /api/brand — Trigger branding processor
 * 
 * Body:
 *   { "action": "process-video", "videoKey": "uploads/user123/video.mp4" }
 *   { "action": "process-video", "videoId": "uuid" }
 *   { "action": "process-all" }
 *   { "action": "status" }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, videoKey, videoId, prefix } = body;

    if (!action) {
      return NextResponse.json({ error: 'Missing "action" field' }, { status: 400 });
    }

    const payload: any = { action, internalSecret: INTERNAL_SECRET };
    if (videoKey) payload.videoKey = videoKey;
    if (videoId) payload.videoId = videoId;
    if (prefix) payload.prefix = prefix;

    const res = await fetch(`${SUPABASE_URL}/functions/v1/branding-processor`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
        'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Failed to trigger branding processor' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/brand — Get branding processing status
 */
export async function GET() {
  try {
    const res = await fetch(`${SUPABASE_URL}/functions/v1/branding-processor`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
        'apikey': process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ action: 'status', internalSecret: INTERNAL_SECRET }),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
