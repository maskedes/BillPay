"use client";

import { useState, useEffect } from 'react';
import { UserPlus, UserCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from '@/app/video/[id]/VideoDetail.module.css';

interface FollowButtonProps {
  followingId: string;
  variant?: 'default' | 'avatar';
}

export default function FollowButton({ followingId, variant = 'default' }: FollowButtonProps) {
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    checkFollowStatus();
  }, [followingId]);

  const checkFollowStatus = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    
    if (user) {
      setCurrentUserId(user.id);
    }

    if (!user || user.id === followingId) {
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('follows')
      .select('*')
      .eq('follower_id', user.id)
      .eq('following_id', followingId)
      .single();

    if (data) setIsFollowing(true);
    setLoading(false);
  };

  const handleFollow = async () => {
    if (!currentUserId) {
      // alert("Please login to follow creators!");
      return;
    }

    if (currentUserId === followingId) {
      return;
    }

    const wasFollowing = isFollowing;
    setIsFollowing(!wasFollowing);

    try {
      if (wasFollowing) {
        const { error } = await supabase
          .from('follows')
          .delete()
          .eq('follower_id', currentUserId)
          .eq('following_id', followingId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('follows')
          .insert({
            follower_id: currentUserId,
            following_id: followingId
          });

        if (error) {
          if (error.code === '23505') return;
          throw error;
        }
      }
    } catch (err) {
      console.error('Follow error:', err);
      setIsFollowing(wasFollowing);
    }
  };

  if (loading || (currentUserId === followingId)) return null;

  if (variant === 'avatar') {
    if (isFollowing) return null; // TikTok hide follow button if already following? Or change icon.
    
    return (
      <button 
        className={styles.avatarFollowBtn} 
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          handleFollow();
        }}
        aria-label="Follow"
      >
        <span className={styles.plusIcon}>+</span>
      </button>
    );
  }

  return (
    <button 
      className={`${styles.subscribeBtn} ${isFollowing ? styles.following : ''}`} 
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        handleFollow();
      }}
    >
      {isFollowing ? (
        <>
          <UserCheck size={18} color="#22c55e" /> <span>Followed</span>
        </>
      ) : (
        <>
          <UserPlus size={18} /> <span>Follow</span>
        </>
      )}
    </button>
  );
}
