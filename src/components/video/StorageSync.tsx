"use client";

import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

export default function StorageSync() {
  useEffect(() => {
    // Attempt to trigger auto-sync on mount
    const triggerSync = async () => {
      try {
        // We call r2-manager to check for new videos in 'porn' and avatars in 'avatars'
        await supabase.functions.invoke('r2-manager', {
          body: { action: 'sync-all' }
        });
      } catch (err) {
        console.error('Storage sync failed:', err);
      }
    };

    // Initial sync
    triggerSync();

    // Set up a 1-second interval to keep the feed fresh as requested
    const interval = setInterval(triggerSync, 1000);

    return () => clearInterval(interval);
  }, []);

  return null; // Invisible utility component
}
