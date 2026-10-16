import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import VideoCard from '@/components/video/VideoCard';
import { getVideos } from '@/lib/videoService';
import { ThumbsUp, ThumbsDown, MoreHorizontal, Globe } from 'lucide-react';
import LikeButton from '@/components/video/LikeButton';
import styles from '../[id]/VideoDetail.module.css';

export const metadata: Metadata = {
  title: 'External Video',
  description: 'Watch an external video on Lumina Pornz.',
  robots: { index: false, follow: true },
};

export default async function ExternalVideoPage({ 
  searchParams 
}: { 
  searchParams: { url: string; title: string; thumb: string } 
}) {
  const { url, title, thumb } = searchParams;
  const { videos: relatedVideos } = await getVideos();
  const isEmbed = url.includes('embed') || url.includes('player');

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.mainContent}>
        <div className={styles.primaryContent}>
          <div className={styles.playerWrapper}>
            <div className={styles.mockPlayer}>
              {isEmbed ? (
                <iframe 
                  src={`${url}${url.includes('?') ? '&' : '?'}autoplay=1&mute=1`} 
                  title={title || 'Video Player'}
                  className={styles.mainVideo}
                  frameBorder="0" 
                  allow="autoplay; fullscreen; picture-in-picture"
                  allowFullScreen
                  scrolling="no"
                  sandbox="allow-scripts allow-same-origin allow-presentation allow-forms"
                />
              ) : (
                <video 
                  src={url} 
                  controls 
                  autoPlay
                  muted
                  playsInline
                  className={styles.mainVideo}
                  poster={thumb}
                />
              )}
            </div>
          </div>

          <div className={styles.videoInfo}>

            <h1 className={styles.title}>{title || 'External Video'}</h1>
            <div className={styles.actionRow}>
              <div className={styles.leftActions}>
                <div className={styles.channelInfo}>
                  <div className={styles.avatar}>W</div>
                  <div>
                    <h3 className={styles.author}>Web Content</h3>
                    <p className={styles.subs}>Sourced from External Scraper</p>
                  </div>
                </div>
              </div>
              <div className={styles.rightActions}>
                <LikeButton videoId={url} initialLikes={0} />
                <button className={styles.actionBtn}><svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path d="M15.964.686a.5.5 0 0 0-.65-.65L.767 5.855H.766l-.452.18a.5.5 0 0 0-.082.887l.41.26.001.002 4.995 3.178 3.178 4.995.002.002.26.41a.5.5 0 0 0 .886-.083zm-1.833 1.89L6.637 10.07l-.215-.338a.5.5 0 0 0-.154-.154l-.338-.215 7.494-7.494 1.178-.471z"/></svg> Share</button>
                <button className={styles.actionBtn} aria-label="More options"><MoreHorizontal size={20} /></button>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.gridContainer}>
          <h2 className={styles.gridTitle}>Recommended</h2>
          <div className={styles.recommendationGrid}>
            {relatedVideos.slice(0, 20).map((v) => (
              <VideoCard 
                key={v.id}
                id={v.id}
                thumbnail={v.thumbnail_url || ''}
                duration="00:00"
                title={v.caption || ''}
                author={v.profiles?.username || 'Creator'}
                views="0"
                postedAt="Recent"
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
