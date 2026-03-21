import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import VideoCard from '@/components/video/VideoCard';
import RealtimeVideoGrid from '@/components/video/RealtimeVideoGrid';
import { getVideos, SortOption } from '@/lib/videoService';
import ExternalAutoFeed from '@/components/video/ExternalAutoFeed';
import Link from 'next/link';
import StorageSync from '@/components/video/StorageSync';
import styles from './Home.module.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function Home({ 
  searchParams 
}: { 
  searchParams: { sortBy?: SortOption; category?: string; type?: 'video' | 'image' | 'account'; q?: string; page?: string } 
}) {
  const currentSort = searchParams.sortBy || 'newest';
  const currentCategory = searchParams.category;
  const currentType = searchParams.type;
  const currentQuery = searchParams.q;
  const currentPage = parseInt(searchParams.page || '1') - 1; // 0-indexed for DB
  const limit = 48;
  
  const { videos: localVideos, count: totalCount } = await getVideos(currentSort, currentCategory, currentQuery, limit, currentPage);
  const filteredVideos = currentType ? localVideos.filter(v => v.type === currentType) : localVideos;
  const showExternal = !currentCategory && (!currentType || currentType === 'video');
  const externalQuery = (currentQuery && currentQuery.trim().length > 0) ? currentQuery.trim() : 'trending';

  const categories = [
    'Hardcore', 'Amateur', 'Anal', 'POV', 'Creampie', 'Group Sex', 'Teen', 'MILF',
    'Blowjob', 'Busty', 'Big Booty', 'Ebony', 'Interracial', 'Latina', 'Mature', 'Trans', 'VR'
  ];

  const totalPages = Math.ceil((totalCount || 0) / limit);

  const sortOptions: { label: string; value: SortOption }[] = [
    { label: 'Newest', value: 'newest' },
    { label: 'Oldest', value: 'oldest' },
    { label: 'Longest', value: 'longest' },
    { label: 'Shortest', value: 'shortest' },
  ];

  const getPageUrl = (page: number) => {
    const next = new URLSearchParams(Object.entries(searchParams).map(([k, v]) => [k, v as string]));
    next.set('page', page.toString());
    return `/?${next.toString()}`;
  };

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.mainContent}>
        <Sidebar />
        <StorageSync />
        <main className={styles.container}>
          <div className={styles.sectionHeader}>
            <h1>
              {currentCategory ? `${currentCategory} Selection` : 'Trending'}
            </h1>
            
            <div className={styles.categoriesBar}>
              <Link 
                href="/" 
                className={`${styles.categoryPill} ${!currentCategory ? styles.categoryActive : ''}`}
              >
                All
              </Link>
              {categories.map(cat => (
                <Link 
                  key={cat}
                  href={`/?category=${encodeURIComponent(cat)}`}
                  className={`${styles.categoryPill} ${currentCategory === cat ? styles.categoryActive : ''}`}
                >
                  {cat}
                </Link>
              ))}
            </div>

            <div className={styles.filtersWrapper}>
              <div className={styles.filters}>
                <Link href="/" className={!searchParams.sortBy && !searchParams.category && !searchParams.type ? styles.active : ''}>
                  Explore
                </Link>
                <Link href="/?type=video" className={searchParams.type === 'video' ? styles.active : ''}>
                  Videos
                </Link>
                <Link href="/?type=image" className={searchParams.type === 'image' ? styles.active : ''}>
                  Images
                </Link>
                <Link href="/?type=account" className={searchParams.type === 'account' ? styles.active : ''}>
                  Accounts
                </Link>
              </div>
              
              <div className={styles.sortSection}>
                <span>Sort by:</span>
                <div className={styles.sortButtons}>
                  {sortOptions.map((opt) => (
                    <Link 
                      key={opt.value}
                      href={`/?sortBy=${opt.value}${currentCategory ? `&category=${currentCategory}` : ''}`}
                      className={`${styles.sortBtn} ${currentSort === opt.value ? styles.sortBtnActive : ''}`}
                    >
                      {opt.label}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className={styles.videoGrid}>
            {/* 1. Show Local Content (Realtime) - PRIORITY */}
            <RealtimeVideoGrid 
              initialVideos={filteredVideos} 
              currentCategory={currentCategory} 
              currentType={currentType}
            />
            
            {localVideos.length > 0 && showExternal && (
              <div className={styles.separator}>
                <h2>More from around the web</h2>
              </div>
            )}

            {/* 2. Show External API Content */}
            <ExternalAutoFeed enabled={showExternal} intervalMs={30000} maxItems={200} query={externalQuery} />
            
            {localVideos.length === 0 && currentType === undefined && (
              <div className={styles.emptyState}>
                <p>No platform content found. Be the first to upload!</p>
              </div>
            )}

            {/* Pagination Component */}
            {totalPages > 1 && (
              <div className={styles.pagination}>
                <Link 
                  href={getPageUrl(Math.max(1, currentPage))} 
                  className={`${styles.pageBtn} ${currentPage === 0 ? styles.pageBtnDisabled : ''}`}
                >
                  Previous
                </Link>
                
                <div className={styles.pageNumbers}>
                  {Array.from({ length: Math.min(8, totalPages) }, (_, i) => {
                    // Show pages around current page if possible, but keep it simple for now
                    const pageNum = i + 1;
                    return (
                      <Link 
                        key={pageNum}
                        href={getPageUrl(pageNum)}
                        className={`${styles.pageBtn} ${currentPage + 1 === pageNum ? styles.pageBtnActive : ''}`}
                      >
                        {pageNum}
                      </Link>
                    )
                  })}
                  {totalPages > 8 && <span style={{ color: 'var(--text-secondary)', alignSelf: 'center' }}>...</span>}
                </div>

                <Link 
                  href={getPageUrl(Math.min(totalPages, currentPage + 2))} 
                  className={`${styles.pageBtn} ${currentPage + 1 === totalPages ? styles.pageBtnDisabled : ''}`}
                >
                  Next
                </Link>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

