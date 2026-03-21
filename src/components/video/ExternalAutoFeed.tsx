"use client";

import { useEffect, useMemo, useRef, useState, memo } from 'react';
import VideoCard from './VideoCard';
import { fetchExternalFeeds, ExternalVideo } from '@/lib/externalFeeds';

interface ExternalAutoFeedProps {
  enabled?: boolean;
  intervalMs?: number;
  maxItems?: number;
  query?: string;
}

function ExternalAutoFeed({ 
  enabled = true, 
  intervalMs = 30000, // Increased from 1000 to 30000 (30s)
  maxItems = 200, 
  query = 'trending' 
}: ExternalAutoFeedProps) {
  const [videos, setVideos] = useState<ExternalVideo[]>([]);
  const isFetchingRef = useRef(false);

  // Clear videos when query changes
  useEffect(() => {
    setVideos([]);
  }, [query]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const tick = async () => {
      if (isFetchingRef.current || cancelled) return;
      
      isFetchingRef.current = true;
      try {
        const next = await fetchExternalFeeds(query);
        if (cancelled) return;

        if (next && next.length > 0) {
          setVideos((prev) => {
            const prevKeys = new Set(prev.map((v) => `${v.source}|${v.id}|${v.url}`));
            const newOnes = next.filter((v) => !prevKeys.has(`${v.source}|${v.id}|${v.url}`));
            
            if (newOnes.length === 0) return prev;
            
            const merged = [...newOnes, ...prev];
            return merged.slice(0, maxItems);
          });
        }
      } catch (error) {
        console.error("External fetch error:", error);
      } finally {
        isFetchingRef.current = false;
      }
    };

    tick();
    const id = setInterval(tick, intervalMs);

    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [enabled, intervalMs, maxItems, query]);

  if (!enabled) return null;

  return (
    <>
      {videos.map((video) => (
        <VideoCard
          key={`${video.source}|${video.id}|${video.url}`}
          id={video.id}
          thumbnail={video.thumbnail}
          duration={video.duration}
          title={video.title}
          author={video.author}
          views={video.views}
          postedAt={video.source}
          verified={true}
          externalUrl={video.url}
        />
      ))}
    </>
  );
}

export default memo(ExternalAutoFeed);

