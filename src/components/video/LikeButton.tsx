"use client";

import { useState, useEffect } from 'react';

import { supabase } from '@/lib/supabase';
import styles from '@/app/video/[id]/VideoDetail.module.css';

interface LikeButtonProps {
  videoId: string;
  initialLikes: number;
}

export default function LikeButton({ videoId, initialLikes }: LikeButtonProps) {
  const [likes, setLikes] = useState(initialLikes);
  const [isLiked, setIsLiked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    checkLikeStatus();
  }, [videoId]);

  const checkLikeStatus = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      setCurrentUserId(user.id);
    }
    
    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('likes')
      .select('id')
      .eq('video_id', videoId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (data) setIsLiked(true);
    if (error) console.error('Error checking like status:', error);
    setLoading(false);
  };

  const handleLike = async () => {
    if (!currentUserId) {
      // Show login/signup modal instead of alert
      window.dispatchEvent(new Event('auth-required'));
      return;
    }

    // Optimistic Update: Instantaneous UI change
    const wasLiked = isLiked;
    setIsLiked(!wasLiked);
    setLikes(prev => wasLiked ? Math.max(0, prev - 1) : prev + 1);

    try {
      if (wasLiked) {
        const { error } = await supabase
          .from('likes')
          .delete()
          .eq('video_id', videoId)
          .eq('user_id', currentUserId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('likes')
          .insert({
            video_id: videoId,
            user_id: currentUserId
          });

        if (error) {
          if (error.code === '23505') return; // Conflict is fine, already liked
          throw error;
        }
      }
    } catch (err) {
      console.error('Like error:', err);
      // Revert if failed
      setIsLiked(wasLiked);
      setLikes(prev => wasLiked ? prev + 1 : Math.max(0, prev - 1));
      alert("Something went wrong. Please try again.");
    }
  };

  return (
    <button 
      className={`${styles.actionBtn} ${isLiked ? styles.liked : ''}`} 
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        handleLike();
      }}
      disabled={loading}
    >
      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 16 16" fill={isLiked ? "#ff4d00" : "currentColor"} color={isLiked ? "#ff4d00" : "currentColor"}>
        <path d="M6.956 1.745C7.021.81 7.908.087 8.864.325l.261.066c.463.116.874.456 1.012.965.22.816.533 2.511.062 4.51a10 10 0 0 1 .443-.051c.713-.065 1.669-.072 2.516.21.518.173.994.681 1.2 1.273.184.532.16 1.162-.234 1.733q.086.18.138.363c.077.27.113.567.113.856s-.036.586-.113.856c-.039.135-.09.273-.16.404.169.387.107.819-.003 1.148a3.2 3.2 0 0 1-.488.901c.054.152.076.312.076.465 0 .305-.089.625-.253.912C13.1 15.522 12.437 16 11.5 16H8c-.605 0-1.07-.081-1.466-.218a4.8 4.8 0 0 1-.97-.484l-.048-.03c-.504-.307-.999-.609-2.068-.722C2.682 14.464 2 13.846 2 13V9c0-.85.685-1.432 1.357-1.615.849-.232 1.574-.787 2.132-1.41.56-.627.914-1.28 1.039-1.639.199-.575.356-1.539.428-2.59z"/>
      </svg>
      <span>{likes}</span>
    </button>
  );
}
