"use client";

import { MessageSquare, Share2, MoreHorizontal, Trash2 } from 'lucide-react';
import LikeButton from './LikeButton';
import DonateButton from './DonateButton';
import styles from '@/app/video/[id]/VideoDetail.module.css';

interface ActionButtonsProps {
  videoId: string;
  creatorId: string;
  initialLikes: number;
  isOwner: boolean;
  onDelete?: () => void | Promise<void>;
}

export default function ActionButtons({ videoId, creatorId, initialLikes, isOwner, onDelete }: ActionButtonsProps) {
  const handleCommentClick = () => {
    window.dispatchEvent(new CustomEvent('toggle-comment-input'));
  };

  const handleShare = async () => {
    try {
      await navigator.share({
        title: document.title,
        url: window.location.href
      });
    } catch (err) {
      // Fallback or ignore cancel
      console.log('Share error:', err);
    }
  };

  return (
    <div className={styles.rightActions}>
      <LikeButton videoId={videoId} initialLikes={initialLikes} />
      
      <button 
        className={styles.actionBtn} 
        aria-label="Comment"
        onClick={handleCommentClick}
      >
        <MessageSquare size={20} /> Comment
      </button>

      {!isOwner && <DonateButton videoId={videoId} creatorId={creatorId} />}

      <button className={styles.actionBtn} aria-label="Share" onClick={handleShare}>
        <Share2 size={20} /> Share
      </button>

      {isOwner && onDelete && (
        <button 
          className={`${styles.actionBtn} ${styles.deleteBtn}`} 
          aria-label="Delete video"
          onClick={onDelete}
        >
          <Trash2 size={20} color="#ff4d4d" />
        </button>
      )}

      <button className={styles.actionBtn} aria-label="More options">
        <MoreHorizontal size={20} />
      </button>
    </div>
  );
}
