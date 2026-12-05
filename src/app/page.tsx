import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import VideoListContainer from '@/components/video/VideoListContainer';
import { getVideos, SortOption } from '@/lib/videoService';
import { Suspense } from 'react';
import StorageSync from '@/components/video/StorageSync';
import MobileSort from '@/components/video/MobileSort';
import Footer from '@/components/layout/Footer';
import Link from 'next/link';

import TagCloud from '@/components/ui/TagCloud';
import TelegramBanner from '@/components/TelegramBanner';
import styles from './Home.module.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const SOFT_404_QUERIES = ['4K', 'Threesome', 'Big Ass'];

export async function generateMetadata({ searchParams }: { searchParams: { q?: string; category?: string; sortBy?: string; type?: string; page?: string } }) {
  const baseUrl = 'https://weblumina.co.uk';

  // Prevent indexing of search result pages (pages rendered from a `q` or `category` query parameter).
  if (searchParams && (searchParams.q || searchParams.category)) {
    const param = searchParams.q ?? searchParams.category ?? '';
    const paramType = searchParams.q ? 'q' : 'category';
    const canonicalUrl = `${baseUrl}/?${paramType}=${encodeURIComponent(param)}`;
    
    // Soft 404 queries: noindex AND nofollow to force Google to drop them
    const isSoft404 = searchParams.q ? SOFT_404_QUERIES.includes(decodeURIComponent(searchParams.q)) : false;
    
    return {
      robots: {
        index: false,
        follow: isSoft404 ? false : true,
      },
      alternates: {
        canonical: canonicalUrl,
      },
    };
  }

  // Sort/filter/pagination variants are duplicates of the homepage content.
  // Point them at the canonical homepage and keep them out of the index.
  if (searchParams && (searchParams.sortBy || searchParams.type || searchParams.page)) {
    return {
      robots: { index: false, follow: true },
      alternates: { canonical: `${baseUrl}/` },
    };
  }

  // Canonical homepage metadata.
  return {
    title: 'Lumina Pornz — Premium Porn Videos & 4K Adult Streaming',
    description: 'Watch premium porn videos in HD & 4K on Lumina Pornz. Stream new adult videos daily, discover top creators and watch live shows — free to browse. 18+.',
    keywords: [
      'porn videos', 'free porn', '4K porn', 'HD adult videos', 'watch porn online',
      'new porn videos', 'adult streaming', 'porn tube', 'lumina pornz',
    ],
    alternates: { canonical: `${baseUrl}/` },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      url: `${baseUrl}/`,
      siteName: 'Lumina Pornz',
      title: 'Lumina Pornz — Premium Porn Videos & 4K Adult Streaming',
      description: 'Stream premium adult videos in 4K, watch live shows and discover new creators on Lumina Pornz.',
    },
  };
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
              'Lumina Pornz'
            )}
          </h1>
          <MobileSort />
        </div>

        <Link href="/live" className={styles.liveBanner}>
          <div className={styles.tickerText}>
            LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS &bull; LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS &bull; LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS &bull; LIVE SEX &bull; WATCH NOW &bull; EXCLUSIVE MODELS &bull; LIVE CHAT &bull; NO REDIRECTS
          </div>
        </Link>

        <TelegramBanner />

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

