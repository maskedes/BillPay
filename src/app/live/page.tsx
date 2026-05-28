import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import Footer from '@/components/layout/Footer';
import { getTopCreators } from '@/lib/videoService';
import styles from './Live.module.css';
import { User, Users, CheckCircle2 } from 'lucide-react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function LivePage() {
  const creators = await getTopCreators(20);

  // Mocking live data for demonstration as we don't have a real stream status yet
  const liveCreators = creators.map((creator: any, index: number) => ({
    ...creator,
    is_live: true,
    viewer_count: Math.floor(Math.random() * 5000) + 100,
    // Using a placeholder or a video thumbnail as a preview
    preview_url: `https://picsum.photos/seed/${creator.id}/600/900` 
  }));

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <Sidebar />
      
      <main className={styles.container}>
        <header className={styles.header}>
          <div className={styles.title}>
            LIVE SHOWS <span className={styles.liveIndicator}>LIVE</span>
          </div>
          <p className={styles.description}>
            Watch your favorite creators live now. Interact, chat, and support them in real-time.
          </p>
        </header>

        {liveCreators.length > 0 ? (
          <div className={styles.creatorGrid}>
            {liveCreators.map((creator: any) => (
              <Link href={`/profile/${creator.id}`} key={creator.id} className={styles.creatorCard}>
                <img 
                  src={creator.preview_url} 
                  alt={creator.username} 
                  className={styles.previewImage}
                />
                
                <div className={styles.onlineBadge}>
                  <span className={styles.onlineDot} />
                  {creator.viewer_count.toLocaleString()} WATCHING
                </div>

                <div className={styles.overlay}>
                  <div className={styles.creatorInfo}>
                    <img 
                      src={creator.avatar_url || '/default-avatar.png'} 
                      alt={creator.username} 
                      className={styles.avatar}
                    />
                    <div className={styles.details}>
                      <div className={styles.username}>
                        {creator.username} 
                        {creator.is_verified && <CheckCircle2 size={16} className={styles.verified} />}
                      </div>
                      <div className={styles.stats}>
                        <div className={styles.viewerCount}>
                          <Users size={14} />
                          {creator.follower_count || 0} followers
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className={styles.emptyState}>
            <User size={48} />
            <h2>No creators are live right now</h2>
            <p>Check back later or follow your favorite creators to get notified.</p>
          </div>
        )}
      </main>

      <div className={styles.footerWrapper}>
        <Footer />
      </div>
    </div>
  );
}
