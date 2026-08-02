"use client";

import { useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';

export default function StorageSync() {
  useEffect(() => {
    let syncing = false;

    const triggerSync = async () => {
      // Prevent overlapping sync calls (race condition guard)
      if (syncing) return;
      syncing = true;
      try {
        await supabase.functions.invoke('r2-manager', {
          body: { action: 'sync-all' }
        });
      } catch (err) {
        console.error('Storage sync failed:', err);
      } finally {
        syncing = false;
      }
    };

    // Initial sync on mount
    triggerSync();

    // Sync every 30 seconds instead of every 1 second to prevent duplicates
    const interval = setInterval(triggerSync, 30000);

    return () => clearInterval(interval);
  }, []);

  return null; // Invisible utility component
}
