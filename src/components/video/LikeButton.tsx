"use client";

import { useState, useEffect } from 'react';
import { ThumbsUp } from 'lucide-react';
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
      .select('*')
      .eq('video_id', videoId)
      .eq('user_id', user.id)
      .single();

    if (data) setIsLiked(true);
    setLoading(false);
  };

  const handleLike = async () => {
    if (!currentUserId) {
      alert("Please login to like videos!");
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
      <ThumbsUp size={20} fill={isLiked ? "#ff4d00" : "none"} color={isLiked ? "#ff4d00" : "currentColor"} /> 
      <span>{likes}</span>
    </button>
  );
}
