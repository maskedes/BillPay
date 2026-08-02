import { getVideos, SortOption } from '@/lib/videoService';
import dynamic from 'next/dynamic';
import Link from 'next/link';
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

function buildPageUrl(page: number, currentSort: SortOption, currentCategory?: string, currentQuery?: string, currentType?: string): string {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (currentSort !== 'newest') params.set('sortBy', currentSort);
  if (currentCategory) params.set('category', currentCategory);
  if (currentQuery) params.set('q', currentQuery);
  if (currentType && currentType !== 'video') params.set('type', currentType);
  const qs = params.toString();
  return qs ? `/?${qs}` : '/';
}

function Pagination({ currentPage, totalPages, currentSort, currentCategory, currentQuery, currentType }: {
  currentPage: number;
  totalPages: number;
  currentSort: SortOption;
  currentCategory?: string;
  currentQuery?: string;
  currentType?: string;
}) {
  if (totalPages <= 1) return null;

  // Show up to 7 page buttons: [1] ... [4] [5] [6] ... [N]
  const pages: (number | 'ellipsis')[] = [];
  const maxVisible = 7;
  
  if (totalPages <= maxVisible) {
    for (let i = 1; i <= totalPages; i++) pages.push(i);
  } else {
    pages.push(1);
    if (currentPage > 3) pages.push('ellipsis');
    
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    
    if (currentPage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
  }

  return (
    <div className={styles.pagination}>
      <Link
        href={buildPageUrl(currentPage - 1, currentSort, currentCategory, currentQuery, currentType)}
        className={`${styles.pageBtn} ${currentPage <= 1 ? styles.pageBtnDisabled : ''}`}
        aria-disabled={currentPage <= 1}
        style={currentPage <= 1 ? { pointerEvents: 'none' } : undefined}
      >
        ‹ Prev
      </Link>

      {pages.map((p, i) =>
        p === 'ellipsis' ? (
          <span key={`ellipsis-${i}`} className={styles.pageBtn} style={{ background: 'transparent', border: 'none', cursor: 'default' }}>…</span>
        ) : (
          <Link
            key={p}
            href={buildPageUrl(p, currentSort, currentCategory, currentQuery, currentType)}
            className={`${styles.pageBtn} ${p === currentPage ? styles.pageBtnActive : ''}`}
          >
            {p}
          </Link>
        )
      )}

      <Link
        href={buildPageUrl(currentPage + 1, currentSort, currentCategory, currentQuery, currentType)}
        className={`${styles.pageBtn} ${currentPage >= totalPages ? styles.pageBtnDisabled : ''}`}
        aria-disabled={currentPage >= totalPages}
        style={currentPage >= totalPages ? { pointerEvents: 'none' } : undefined}
      >
        Next ›
      </Link>
    </div>
  );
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

  const { videos: localVideos, count: totalCount } = await getVideos(
    currentSort, 
    currentCategory, 
    currentQuery, 
    limit, 
    undefined, 
    undefined,
    (currentType === 'video' || currentType === 'image') ? currentType : undefined,
    dbPage
  );

  const currentPage = dbPage + 1;
  const totalPages = Math.ceil(totalCount / limit);
  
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

      <Pagination
        currentPage={currentPage}
        totalPages={totalPages}
        currentSort={currentSort}
        currentCategory={currentCategory}
        currentQuery={currentQuery}
        currentType={currentType}
      />
    </div>
  );
}
