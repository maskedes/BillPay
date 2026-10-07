import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { deleteLiveInput } from '@/lib/cloudflareStream';

/**
 * POST /api/live/stop
 * Ends a live stream: deletes the Cloudflare live input (if any) and removes
 * the live session row.
 *
 * Body: { sessionId: string, uid?: string }
 */
export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!supabaseUrl || !supabaseServiceKey) {
      return NextResponse.json({ error: 'Server configuration error' }, { status: 500 });
    }
    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

    // Authenticate so guests can't kill other people's streams.
    const authHeader = req.headers.get('authorization');
    let userId: string | null = null;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      const { data } = await supabaseAdmin.auth.getUser(token);
      userId = data.user?.id ?? null;
    }

    const { sessionId, uid } = await req.json().catch(() => ({}));

    // 1) Tear down the Cloudflare live input (stops ingest + deletes recording).
    if (uid) {
      await deleteLiveInput(uid).catch((err) =>
        console.warn('Failed to delete Cloudflare live input:', err?.message)
      );
    }

    // 2) Remove the session row. Guests can only remove their own (user_id null).
    if (sessionId) {
      let query = supabaseAdmin.from('live_sessions').delete().eq('id', sessionId);
      if (!userId) {
        query = query.is('user_id', null);
      } else {
        query = query.eq('user_id', userId);
      }
      const { error } = await query;
      if (error) console.warn('Failed to delete live session:', error.message);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('POST /api/live/stop failed:', err);
    return NextResponse.json(
      { error: err?.message || 'Failed to stop live stream' },
      { status: 500 }
    );
  }
}
