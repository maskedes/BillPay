'use client';

import { useEffect, useRef, useState } from 'react';
import RealtimeVideoGrid from './RealtimeVideoGrid';
import { Video } from '@/lib/videoService';
import styles from '@/app/Home.module.css';


interface InfiniteFeedProps {
  initialVideos: Video[];
  filters: {
    sortBy?: string;
    category?: string;
    q?: string;
    type?: string;
    limit?: number;
  };
  showExternal?: boolean;
}

export default function InfiniteFeed({
  initialVideos,
  filters,
  showExternal = true
}: InfiniteFeedProps) {
  const [videos, setVideos] = useState<Video[]>(initialVideos);
  const [loading, setLoading] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [cursor, setCursor] = useState<{ createdAt: string; id: string } | null>(
    initialVideos.length > 0
      ? {
          createdAt: initialVideos[initialVideos.length - 1].created_at,
          id: initialVideos[initialVideos.length - 1].id
        }
      : null
  );

  const loaderRef = useRef<HTMLDivElement>(null);

  // Sync with initial videos on prop changes
  useEffect(() => {
    setVideos(initialVideos);
    setHasMore(true);
    setCursor(
      initialVideos.length > 0
        ? {
            createdAt: initialVideos[initialVideos.length - 1].created_at,
            id: initialVideos[initialVideos.length - 1].id
          }
        : null
    );
  }, [initialVideos]);

  // 🔥 Intersection Observer (core)
  useEffect(() => {
    const observer = new IntersectionObserver(
      async (entries) => {
        if (!entries[0].isIntersecting || loading || !hasMore) return;

        setLoading(true);

        try {
          const res = await fetch('/api/feed', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ cursor, filters, showExternal })
          });

          const nextVideos = await res.json();

          if (nextVideos && nextVideos.length > 0) {
            setVideos((prev) => {
              const existingIds = new Set(prev.map(v => v.id));
              const uniqueNew = nextVideos.filter((v: Video) => !existingIds.has(v.id));
              return [...prev, ...uniqueNew];
            });

            const last = nextVideos[nextVideos.length - 1];
            setCursor({
              createdAt: last.created_at,
              id: last.id
            });
          } else {
            setHasMore(false);
          }
        } catch (error) {
          console.error("Infinite scroll error:", error);
        } finally {
          setLoading(false);
        }
      },
      { rootMargin: '400px' }
    );

    if (loaderRef.current) observer.observe(loaderRef.current);

    return () => observer.disconnect();
  }, [cursor, loading, hasMore, filters, showExternal]);

  return (
    <div className={styles.videoGrid}>
      <RealtimeVideoGrid 
        initialVideos={videos} 
        currentCategory={filters.category} 
        currentType={filters.type as any} 
      />

      <div ref={loaderRef} style={{ height: 100, gridColumn: '1 / -1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {loading && <p style={{ color: 'var(--text-secondary)' }}>Loading more content...</p>}
        {!hasMore && videos.length > 0 && <p style={{ color: 'var(--text-secondary)' }}>You&apos;ve reached the end of the line!</p>}
      </div>
    </div>
  );

}
