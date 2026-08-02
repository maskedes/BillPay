"use client";

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

function getSessionId(): string {
  let sessionId = localStorage.getItem('view_session_id');
  if (!sessionId) {
    sessionId = crypto.randomUUID();
    localStorage.setItem('view_session_id', sessionId);
  }
  return sessionId;
}

export default function ViewTracker({ videoId }: { videoId: string }) {
  useEffect(() => {
    const trackView = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const viewerId = session?.user?.id || null;
      const sessionId = viewerId ? null : getSessionId();
      
      const { error } = await supabase
        .from('video_views')
        .insert({
          video_id: videoId,
          viewer_id: viewerId,
          session_id: sessionId
        });

      // Silently ignore 23505 (duplicate view) and 23503 (FK violation)
      if (error && error.code !== '23505' && error.code !== '23503') {
        console.warn('View tracking error:', error.message);
      }
    };

    trackView();
  }, [videoId]);

  return null;
}
