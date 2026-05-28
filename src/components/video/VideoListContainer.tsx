import { getVideos, SortOption } from '@/lib/videoService';
import dynamic from 'next/dynamic';
import styles from '@/app/Home.module.css';

const InfiniteFeed = dynamic(() => import('./InfiniteFeed'), {
  ssr: true, // Maintain SSR for SEO but separate JS bundle
});

interface VideoListContainerProps {
  currentSort: SortOption;
  currentCategory?: string;
  currentType?: 'video' | 'image' | 'account' | undefined;
  currentQuery?: string;
  dbPage: number;
  limit: number;
  showExternal?: boolean;
}

export default async function VideoListContainer({
  currentSort,
  currentCategory,
  currentType,
  currentQuery,
  dbPage,
  limit,
  showExternal = true
}: VideoListContainerProps) {
  // If type is 'account', we don't fetch from videos table (placeholder for now)
  if (currentType === 'account') {
    return (
      <div className={styles.emptyState}>
        <p>Account search logic coming soon!</p>
      </div>
    );
  }

  const { videos: localVideos } = await getVideos(
    currentSort, 
    currentCategory, 
    currentQuery, 
    limit, 
    undefined, 
    undefined,
    (currentType === 'video' || currentType === 'image') ? currentType : undefined
  );
  
  if (localVideos.length === 0 && !showExternal) {
    return (
      <div className={styles.emptyState}>
        <p>
          {currentQuery ? `No results found for "${currentQuery}"` : "No platform content found. Be the first to upload!"}
        </p>
      </div>
    );
  }
  return (
    <div>
      {/* Hero preview for first available video to make content immediately visible */}
      {localVideos.length > 0 && (
        <section style={{ marginBottom: 20 }}>
          <div style={{ borderRadius: 12, overflow: 'hidden', background: 'var(--bg-card)', border: '1px solid var(--glass-border)' }}>
            <video
              src={localVideos[0].video_url}
              controls
              style={{ width: '100%', maxHeight: 480, objectFit: 'cover', display: 'block' }}
              poster={localVideos[0].thumbnail_url || ''}
            />
            <div style={{ padding: 12 }}>
              <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700 }}>{localVideos[0].caption || 'Featured'}</h2>
              <p style={{ margin: '6px 0 0', color: 'var(--text-secondary)' }}>{localVideos[0].profiles?.username || localVideos[0].author_name || ''}</p>
            </div>
          </div>
        </section>
      )}

      <InfiniteFeed 
        initialVideos={localVideos}
        filters={{
          sortBy: currentSort,
          category: currentCategory,
          q: currentQuery,
          type: currentType,
          limit: limit
        }}
        showExternal={showExternal}
      />
    </div>
  );
}
