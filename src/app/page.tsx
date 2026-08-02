import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import VideoListContainer from '@/components/video/VideoListContainer';
import { getVideos, SortOption } from '@/lib/videoService';
import { Suspense } from 'react';
import StorageSync from '@/components/video/StorageSync';
import MobileSort from '@/components/video/MobileSort';
import Footer from '@/components/layout/Footer';
import Link from 'next/link';
import AdContainer from '@/components/ads/AdContainer';
import TagCloud from '@/components/ui/TagCloud';
import styles from './Home.module.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export async function generateMetadata({ searchParams }: { searchParams: { q?: string } }) {
  // Prevent indexing of search result pages (pages rendered from a `q` query parameter).
  if (searchParams && searchParams.q) {
    return {
      robots: {
        index: false,
        follow: true,
      },
    };
  }

  return {};
}

export default async function Home({ 
  searchParams 
}: { 
  searchParams: { sortBy?: SortOption; category?: string; type?: 'video' | 'image' | 'account'; q?: string; page?: string } 
}) {
  const currentSort = searchParams.sortBy || 'newest';
  const currentCategory = searchParams.category;
  const currentType = searchParams.type;
  const currentQuery = searchParams.q;
  const page = parseInt(searchParams.page || '1');
  const dbPage = Math.max(0, page - 1);
  const limit = 48;
  
  const showExternal = !currentCategory && !currentQuery && (!currentType || currentType === 'video');

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <Sidebar />
      <StorageSync />
      
      <main className={styles.container}>
        <div className={styles.homeTitleWrapper}>
          <h1 className={styles.homeTitle}>
            {currentCategory ? (
              <>{currentCategory} Selection | Lumina Pornz</>
            ) : (
              'Lumina Pornz - Premium Streaming & Content'
            )}
          </h1>
          <MobileSort />
        </div>

        <Link href="/live" className={styles.liveBanner}>
          <div className={styles.tickerText}>
            LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS &bull; LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS &bull; LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS &bull; LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS
          </div>
        </Link>

        {/* Ad Space */}
        <AdContainer 
          id="container-fbe802a2ed4e372bc0c6e50d3747b233" 
          label="Recommended for you"
        />

        <TagCloud />


        <Suspense fallback={<div className={styles.emptyState}><p>Loading content...</p></div>}>
          <VideoListContainer 
            currentSort={currentSort}
            currentCategory={currentCategory}
            currentType={currentType}
            currentQuery={currentQuery}
            dbPage={dbPage}
            limit={limit}
            showExternal={showExternal}
          />
        </Suspense>
      </main>

      <div className={styles.footerWrapper}>
        <Footer />
      </div>
    </div>
  );
}

