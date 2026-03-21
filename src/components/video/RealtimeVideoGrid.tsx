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
    // Sync when initialVideos change from server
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
          console.log('Realtime update:', payload);
          
          if (payload.eventType === 'INSERT') {
            const newVideo = payload.new as Video;
            // Check if it matches current category AND type filter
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
      {videos.map((video) => (
        <VideoCard 
          key={video.id}
          id={video.id}
          thumbnail={video.thumbnail_url || ''}
          videoUrl={video.video_url}
          duration={video.duration ? `${Math.floor(video.duration / 60)}:${(video.duration % 60).toString().padStart(2, '0')}` : ""}
          title={video.caption || ''}
          author={video.profiles?.username || ''}
          authorAvatar={video.profiles?.avatar_url || ''}
          views={`${video.likes_count || 0}`}
          postedAt={video.created_at ? new Date(video.created_at).toLocaleDateString() : ''}
          verified={video.profiles?.is_verified}
          contentType={video.type}
          isPremium={video.is_premium}
        />
      ))}
    </>
  );
}
