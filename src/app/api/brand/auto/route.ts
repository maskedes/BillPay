import { NextRequest, NextResponse } from 'next/server';

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const INTERNAL_SECRET = process.env.R2_MANAGER_INTERNAL_SECRET || 'LUMINA_INTERNAL_SYNC_SECRET_2026';

/**
 * POST /api/brand/auto — Auto-brand a newly uploaded video
 * 
 * Called after video upload completes. Triggers the cloud branding
 * processor to attach intro/outro branding to the video.
 * 
 * Body:
 *   { "videoKey": "uploads/user123/video.mp4" }
 *   { "videoId": "uuid-of-video-record" }
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { videoKey, videoId } = body;

    if (!videoKey && !videoId) {
      return NextResponse.json({ error: 'Provide videoKey or videoId' }, { status: 400 });
    }

    // Call the branding-processor Edge Function
    const payload: any = {
      action: 'process-video',
      internalSecret: INTERNAL_SECRET,
    };
    if (videoKey) payload.videoKey = videoKey;
    if (videoId) payload.videoId = videoId;

    const res = await fetch(`${SUPABASE_URL}/functions/v1/branding-processor`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
        'apikey': SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        { error: 'Branding failed', details: data },
        { status: res.status }
      );
    }

    return NextResponse.json({
      message: 'Video branded successfully',
      ...data,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || 'Auto-branding failed' },
      { status: 500 }
    );
  }
}
