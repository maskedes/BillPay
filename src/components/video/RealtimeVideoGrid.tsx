"use client";

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import VideoCard from './VideoCard';
import { Video } from '@/lib/videoService';

interface RealtimeVideoGridProps {
  initialVideos: Video[];
  currentCategory?: string;
  currentType?: 'video' | 'image' | 'account';
}

export default function RealtimeVideoGrid({ initialVideos, currentCategory, currentType }: RealtimeVideoGridProps) {
  const [videos, setVideos] = useState<Video[]>(initialVideos);

  useEffect(() => {
    // Sync when initialVideos change from parent (InfiniteFeed)
    setVideos(initialVideos);
  }, [initialVideos]);

  useEffect(() => {
    const channel = supabase
      .channel('video-updates')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'videos'
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const newVideo = payload.new as Video;
            const categoryMatch = !currentCategory || newVideo.category === currentCategory;
            const typeMatch = !currentType || newVideo.type === currentType;
            
            if (categoryMatch && typeMatch) {
              setVideos((prev) => [newVideo, ...prev]);
            }
          } else if (payload.eventType === 'DELETE') {
            setVideos((prev) => prev.filter((v) => v.id !== payload.old.id));
          } else if (payload.eventType === 'UPDATE') {
            const updatedVideo = payload.new as Video;
            setVideos((prev) =>
              prev.map((v) => (v.id === updatedVideo.id ? { ...v, ...updatedVideo } : v))
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentCategory, currentType]);

  return (
    <>
      {videos.map((video, i) => (
        <VideoCard 
          key={video.id}
          priority={i === 0}
          id={video.id}
          thumbnail={video.thumbnail_url || ''}
          videoUrl={video.video_url}
          duration={video.duration ? `${Math.floor(video.duration / 60)}:${(video.duration % 60).toString().padStart(2, '0')}` : ""}
          title={video.caption || ''}
          author={video.profiles?.username || video.author_name || ''}
          authorAvatar={video.profiles?.avatar_url || ''}
          views={`${video.views_count || video.likes_count || 0}`}
          postedAt={video.is_external ? video.external_source || 'External' : new Date(video.created_at).toLocaleDateString()}
          verified={video.profiles?.is_verified}
          contentType={video.type}
          isPremium={video.is_premium}
          externalUrl={video.is_external ? video.video_url : undefined}
        />
      ))}
    </>
  );
}
