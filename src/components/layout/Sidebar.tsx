"use client";

import { Home, Users, Star, TrendingUp, Compass, CheckCircle2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { getTopCreators } from '@/lib/videoService';
import Link from 'next/link';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  const [topCreators, setTopCreators] = useState<any[]>([]);

  useEffect(() => {
    getTopCreators(8).then(setTopCreators);
  }, []);

  return (
    <aside className={styles.sidebar}>
      <div className={styles.section}>
        <h3 className={styles.title}>Main Menu</h3>
        <Link href="/" className={`${styles.item} ${styles.active}`}>
          <Home size={20} />
          <span>Home</span>
        </Link>
        <Link href="/?sortBy=newest" className={styles.item}>
          <TrendingUp size={20} />
          <span>Trending</span>
        </Link>
        <Link href="/?sortBy=longest" className={styles.item}>
          <Star size={20} />
          <span>Top Rated</span>
        </Link>
      </div>

      <div className={styles.divider} />

      <div className={styles.section}>
        <h3 className={styles.title}>Featured Models</h3>
        {topCreators.map((creator) => (
          <Link 
            key={creator.id} 
            href={`/actor/${encodeURIComponent(creator.username || 'Anonymous')}`} 
            className={styles.creatorItem}
          >
            <div className={styles.avatarMini}>
              {creator.avatar_url ? (
                <img src={creator.avatar_url} alt={creator.username} />
              ) : (
                creator.username?.charAt(0) || 'U'
              )}
            </div>
            <span className={styles.creatorName}>{creator.username || 'Anonymous'}</span>
            {creator.is_verified && <CheckCircle2 size={12} className={styles.verifiedIcon} />}
          </Link>
        ))}
      </div>

      <div className={styles.divider} />

      <div className={styles.section}>
        <h3 className={styles.title}>Discover</h3>
        <Link href="/" className={styles.item}>
          <Compass size={20} />
          <span>Live Sex</span>
        </Link>
      </div>
    </aside>
  );
}
