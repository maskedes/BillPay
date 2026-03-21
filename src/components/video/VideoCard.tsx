"use client";

import React, { memo, useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { MoreVertical, Play, CheckCircle2, User } from 'lucide-react';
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
  isPremium = false
}: VideoCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hoverTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isHovered && videoRef.current) {
      // Small delay before playing to prevent accidental plays while scrolling
      hoverTimeoutRef.current = setTimeout(() => {
        videoRef.current?.play().catch(() => {});
      }, 400);
    } else if (!isHovered && videoRef.current) {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
    }
    return () => {
      if (hoverTimeoutRef.current) clearTimeout(hoverTimeoutRef.current);
    };
  }, [isHovered]);
  const isAccount = contentType === 'account';
  const href = isAccount ? `/profile/${id}` : (externalUrl ? `/video/external?url=${encodeURIComponent(externalUrl)}&title=${encodeURIComponent(title)}&thumb=${encodeURIComponent(thumbnail)}&type=${contentType}` : `/video/${id}`);

  const formatViews = (num: number | string) => {
    const val = typeof num === 'string' ? parseInt(num) : num;
    if (isNaN(val)) return num;
    if (val >= 1000000) return (val / 1000000) % 1 === 0 ? (val / 1000000) + 'm' : (val / 1000000).toFixed(1) + 'm';
    if (val >= 1000) return (val / 1000) % 1 === 0 ? (val / 1000) + 'k' : (val / 1000).toFixed(1) + 'k';
    return val;
  };

  return (
    <div 
      className={`${styles.card} ${isAccount ? styles.accountCard : ''}`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <Link href={href} className={styles.thumbnailLink}>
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
          {thumbnail?.startsWith('http') ? (
             /* Standard img tag for external thumbnails to bypass Referrer blocks */
             <img 
               src={thumbnail} 
               alt={title} 
               className={`${styles.thumbnail} ${isAccount ? styles.avatarThumbnail : ''}`}
               referrerPolicy="no-referrer"
               loading="lazy"
             />
          ) : thumbnail ? (
            <Image 
              src={thumbnail} 
              alt={title} 
              fill 
              className={`${styles.thumbnail} ${isAccount ? styles.avatarThumbnail : ''}`}
              sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
            />
          ) : (
            <div className={styles.thumbnailPlaceholder}>
              {contentType === 'video' ? '🎬' : '📷'}
            </div>
          )}
          {contentType === 'video' && <div className={styles.duration}>{duration}</div>}
          <div className={styles.qualityBadge}>
            {isAccount ? 'Creator' : contentType === 'image' ? 'IMG' : (isPremium ? 'PREMIUM' : '4K')}
          </div>
          <div className={styles.overlay}>
            {contentType === 'video' ? <Play fill="white" size={32} /> : isAccount ? <User size={32} /> : null}
          </div>
        </div>
      </Link>
      
      <div className={styles.content}>
        <Link href={`/actor/${encodeURIComponent(author)}`} className={styles.avatarLink} onClick={(e) => e.stopPropagation()}>
          <div className={styles.avatar}>
            {authorAvatar ? (
              <img src={authorAvatar} alt={author} className={styles.avatarImage} loading="lazy" />
            ) : (
              author.charAt(0)
            )}
            {verified && (
              <div className={styles.verifiedBadgeOverlay}>
                <CheckCircle2 size={10} fill="var(--accent)" color="white" />
              </div>
            )}
          </div>
        </Link>
        <div className={styles.info}>
          <Link href={href} className={styles.titleLink}>
            <h3 className={styles.title}>{title}</h3>
          </Link>
          <div className={styles.authorRow}>
            <Link
              href={`/actor/${encodeURIComponent(author)}`}
              className={styles.author}
              onClick={(e) => e.stopPropagation()}
            >
              {author}
            </Link>
            {verified && <CheckCircle2 size={12} className={styles.verifiedIcon} />}
          </div>
          <div className={styles.stats}>
            <span>{formatViews(views)} views</span>
            <span className={styles.dot}>•</span>
            <span>{postedAt}</span>
          </div>
        </div>
        <button className={styles.moreBtn} aria-label="More actions">
          <MoreVertical size={18} />
        </button>
      </div>
    </div>
  );
}

export default memo(VideoCard);

