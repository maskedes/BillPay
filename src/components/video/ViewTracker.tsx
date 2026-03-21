"use client";

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

export default function ViewTracker({ videoId }: { videoId: string }) {
  useEffect(() => {
    const trackView = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      
      const { error } = await supabase
        .from('video_views')
        .insert({
          video_id: videoId,
          viewer_id: session?.user?.id || null
        });

      // Silently ignore 409 Conflict (duplicate view)
      if (error && error.code !== '23505') {
        console.warn('View tracking error:', error.message);
      }
    };

    trackView();
  }, [videoId]);

  return null;
}
