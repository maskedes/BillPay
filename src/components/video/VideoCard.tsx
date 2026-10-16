"use client";

import React, { memo, useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Play, User } from 'lucide-react';
import styles from './VideoCard.module.css';

interface VideoCardProps {
  id: string;
  thumbnail: string;
  duration: string;
  title: string;
  author: string;
  authorAvatar?: string;
  views: number | string;
  postedAt: string;
  verified?: boolean;
  externalUrl?: string;
  videoUrl?: string;
  contentType?: 'video' | 'image' | 'account';
  isPremium?: boolean;
  variant?: 'standard' | 'compact';
  priority?: boolean;
}

function VideoCard({
  id,
  thumbnail,
  duration,
  title,
  author,
  authorAvatar,
  views,
  postedAt,
  verified,
  externalUrl,
  videoUrl,
  contentType = 'video',
  isPremium = false,
  variant = 'standard',
  priority = false
}: VideoCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [hoverPreviewsEnabled, setHoverPreviewsEnabled] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Read localStorage after mount (SSR-safe)
  useEffect(() => {
    if (typeof window !== 'undefined') {
      setHoverPreviewsEnabled(localStorage.getItem('video-previews') !== 'false');
    }
  }, []);

  // Listen for setting changes from Settings page
  useEffect(() => {
    const handler = (e: Event) => {
      setHoverPreviewsEnabled((e as CustomEvent).detail);
    };
    window.addEventListener('video-previews-changed', handler);
    return () => window.removeEventListener('video-previews-changed', handler);
  }, []);

  useEffect(() => {
    if (!hoverPreviewsEnabled) return;
    if (isHovered && videoRef.current) {
      // Small delay before playing to prevent accidental plays while scrolling
      hoverTimeoutRef.current = setTimeout(() => {
        if (videoRef.current?.src && videoRef.current.src.length > 0) {
          videoRef.current.play().catch(() => {});
        }
      }, 400);
    } else if (!isHovered && videoRef.current) {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, [isHovered, hoverPreviewsEnabled]);
  const isAccount = contentType === 'account';
  const href = isAccount ? `/profile/${id}` : (externalUrl ? `/video/external?url=${encodeURIComponent(externalUrl)}&title=${encodeURIComponent(title)}&thumb=${encodeURIComponent(thumbnail)}&type=${contentType}` : `/video/${id}`);

  const formatViews = (num: number | string) => {
    const val = typeof num === 'string' ? parseInt(num) : num;
    if (isNaN(val)) return num;
    if (val >= 1000000) return (val / 1000000) % 1 === 0 ? (val / 1000000) + 'm' : (val / 1000000).toFixed(1) + 'm';
    if (val >= 1000) return (val / 1000) % 1 === 0 ? (val / 1000) + 'k' : (val / 1000).toFixed(1) + 'k';
    return val;
  };

  const displayTitle = title && title !== 'Untitled' ? title : 'Untitled Video';

  return (
    <Link 
      href={href} 
      className={`${styles.card} ${variant === 'compact' ? styles.compact : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div className={styles.thumbnailContainer}>
        {videoUrl && isHovered && contentType === 'video' && (
          <video
            ref={videoRef}
            src={videoUrl}
            muted
            loop
            playsInline
            className={styles.previewVideo}
          />
        )}
        {thumbnail ? (
          <Image 
            src={thumbnail} 
            alt={displayTitle} 
            fill 
            className={styles.thumbnail}
            sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            referrerPolicy="no-referrer"
            priority={priority}
          />
        ) : (
          <div className={styles.thumbnailPlaceholder}>
            {contentType === 'video' ? '🎬' : '📷'}
          </div>
        )}
        {contentType === 'video' && <div className={styles.duration}>{duration}</div>}
        <div className={styles.overlay}>
           <div className={styles.playCircle}>
             {contentType === 'video' ? <Play fill="white" size={variant === 'compact' ? 16 : 24} /> : isAccount ? <User size={24} /> : null}
           </div>
        </div>
      </div>
    
      <h3 className={styles.title} title={displayTitle}>{displayTitle}</h3>
      <div className={styles.meta}>
        <span className={styles.author}>{author || 'Anonymous'}</span>
        {verified && <img src="/verified-badge.png" alt="Verified" className={styles.verifiedBadge} width={12} height={12} />}
        <span className={styles.dot}>·</span>
        <span>{formatViews(views)} views</span>
      </div>
    </Link>

  );
}

export default memo(VideoCard);

