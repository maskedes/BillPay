import Navbar from '@/components/layout/Navbar';
import VideoCard from '@/components/video/VideoCard';
import { getVideos } from '@/lib/videoService';
import { ThumbsUp, ThumbsDown, Share2, MoreHorizontal, Globe } from 'lucide-react';
import LikeButton from '@/components/video/LikeButton';
import styles from '../[id]/VideoDetail.module.css';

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
                <button className={styles.actionBtn}><Share2 size={20} /> Share</button>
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
