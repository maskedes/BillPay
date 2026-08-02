"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import Footer from '@/components/layout/Footer';
import ExternalAutoFeed from '@/components/video/ExternalAutoFeed';
import VideoCard from '@/components/video/VideoCard';
import { getVideosByUsername, Video } from '@/lib/videoService';
import { User } from 'lucide-react';
import styles from './ActorProfile.module.css';

export const dynamic = 'force-dynamic';

export default function ActorProfilePage() {
  const params = useParams();
  const name = decodeURIComponent(params.name as string);
  const [localVideos, setLocalVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      const vids = await getVideosByUsername(name);
      setLocalVideos(vids);
      setLoading(false);
    }
    loadData();
  }, [name]);

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <Sidebar />
      
      <main className={styles.container}>
        <div className={styles.profileHeader}>
          <div className={styles.avatar}>
            {localVideos[0]?.profiles?.avatar_url ? (
              <img src={localVideos[0].profiles.avatar_url} className={styles.avatarImg} alt={name} />
            ) : (
              <User size={48} />
            )}
          </div>
          <div className={styles.profileInfo}>
            <h1 className={styles.name}>{name}</h1>
            <p className={styles.subtitle}>Content Creator • {localVideos.length} Local Videos</p>
          </div>
        </div>

        <div className={styles.sectionTitle}>
          <h2>Videos by {name}</h2>
        </div>

        <div className={styles.videoGrid}>
          {localVideos.map((v) => (
            <VideoCard 
              key={v.id}
              id={v.id}
              thumbnail={v.thumbnail_url || ''}
              videoUrl={v.video_url}
              duration={v.duration ? `${Math.floor(v.duration / 60)}:${(v.duration % 60).toString().padStart(2, '0')}` : "00:00"}
              title={v.caption || ''}
              author={v.profiles?.username || ''}
              authorAvatar={v.profiles?.avatar_url || ''}
              views={`${v.views_count || v.likes_count || 0}`}
              postedAt={new Date(v.created_at).toLocaleDateString()}
              verified={v.profiles?.is_verified}
              isPremium={v.is_premium}
            />
          ))}

          <ExternalAutoFeed enabled={true} intervalMs={3000} maxItems={20} query={name} />
        </div>
      </main>

      <div className={styles.footerWrapper}>
        <Footer />
      </div>
    </div>
  );
}

