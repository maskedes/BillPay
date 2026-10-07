"use client";

import { Trash2 } from 'lucide-react';
import LikeButton from './LikeButton';
import DonateButton from './DonateButton';
import SaveToPlaylistButton from './SaveToPlaylistButton';
import styles from '@/app/video/[id]/VideoDetail.module.css';

interface ActionButtonsProps {
  videoId: string;
  creatorId: string;
  initialLikes: number;
  initialComments: number;
  isOwner: boolean;
  onDelete?: () => void | Promise<void>;
}

export default function ActionButtons({ videoId, creatorId, initialLikes, initialComments, isOwner, onDelete }: ActionButtonsProps) {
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
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
          <path d="M8 15c4.418 0 8-3.134 8-7s-3.582-7-8-7-8 3.134-8 7c0 1.76.743 3.37 1.97 4.6-.097 1.016-.417 2.13-.771 2.966-.079.186.074.394.273.362 2.256-.37 3.597-.938 4.18-1.234A9 9 0 0 0 8 15"/>
        </svg>
        <span>{initialComments}</span>
      </button>

      <SaveToPlaylistButton videoId={videoId} />

      {!isOwner && <DonateButton videoId={videoId} creatorId={creatorId} />}

      <button className={styles.actionBtn} aria-label="Share" onClick={handleShare}>
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
          <path d="M15.964.686a.5.5 0 0 0-.65-.65L.767 5.855H.766l-.452.18a.5.5 0 0 0-.082.887l.41.26.001.002 4.995 3.178 3.178 4.995.002.002.26.41a.5.5 0 0 0 .886-.083zm-1.833 1.89L6.637 10.07l-.215-.338a.5.5 0 0 0-.154-.154l-.338-.215 7.494-7.494 1.178-.471z"/>
        </svg>
        <span>Share</span>
      </button>

      <button className={styles.actionBtn} aria-label="Copy link" onClick={() => navigator.clipboard.writeText(window.location.href)}>
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
          <path d="M6.354 5.5H4a3 3 0 0 0 0 6h3a3 3 0 0 0 2.83-4H9q-.13 0-.25.031A2 2 0 0 1 7 10.5H4a2 2 0 1 1 0-4h1.535c.218-.376.495-.714.82-1z"/>
          <path d="M9 5.5a3 3 0 0 0-2.83 4h1.098A2 2 0 0 1 9 6.5h3a2 2 0 1 1 0 4h-1.535a4 4 0 0 1-.82 1H12a3 3 0 1 0 0-6z"/>
        </svg>
        <span>Copy Link</span>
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


    </div>
  );
}
