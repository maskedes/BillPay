import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import VideoCard from '@/components/video/VideoCard';
import { getVideos, getVideoById } from '@/lib/videoService';
import { CheckCircle2 } from 'lucide-react';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import Tags from '@/components/ui/Tags';
import Link from 'next/link';
import ViewTracker from '@/components/video/ViewTracker';
import FollowButton from '@/components/video/FollowButton';
import CommentSection from '@/components/video/CommentSection';
import ActionButtons from '@/components/video/ActionButtons';
import PremiumUpgradeButton from '@/components/video/PremiumUpgradeButton';
import ModernPlayer from '@/components/video/ModernPlayer';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import Footer from '@/components/layout/Footer';
import styles from './VideoDetail.module.css';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { id: string } }) {
  const video = await getVideoById(params.id);
  if (!video) {
    return {
      title: 'Video not found',
      robots: { index: false, follow: false },
    };
  }
  
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://weblumina.co.uk';
  const title = video.caption || 'Untitled Video';
  const canonical = `${siteUrl}/video/${params.id}`;
  const tagList = video.tags ? video.tags.split(',').map((t) => t.trim()).filter(Boolean) : [];
  const description =
    (video.caption ? `${video.caption} — ` : '') +
    `Watch this video on Lumina Pornz in HD${tagList.length ? ` (${tagList.slice(0, 6).join(', ')})` : ''}. Premium adult streaming, new videos daily.`;
  
  // Ensure thumbnail URL is absolute and has a fallback
  let thumbnailUrl = video.thumbnail_url || '';
  if (thumbnailUrl && !thumbnailUrl.startsWith('http')) {
    thumbnailUrl = `${siteUrl}${thumbnailUrl.startsWith('/') ? '' : '/'}${thumbnailUrl}`;
  }
  // Fallback thumbnail if none exists
  if (!thumbnailUrl) {
    thumbnailUrl = `${siteUrl}/logo.png`;
  }
  
  return {
    title,
    description,
    keywords: [...tagList, 'porn video', 'adult streaming', 'lumina pornz'],
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${title} | Lumina Pornz`,
      description,
      images: [{ url: thumbnailUrl, alt: title }],
      type: 'video.other',
      url: canonical,
      siteName: 'Lumina Pornz',
      locale: 'en_US',
    },
    twitter: {
      card: 'summary_large_image',
      title: title,
      description: description,
      images: [thumbnailUrl],
      site: '@LuminaPornz',
    },
  };
}

const formatCount = (num: number) => {
  if (num >= 1000000) return (num / 1000000) % 1 === 0 ? (num / 1000000) + 'm' : (num / 1000000).toFixed(1) + 'm';
  if (num >= 1000) return (num / 1000) % 1 === 0 ? (num / 1000) + 'k' : (num / 1000).toFixed(1) + 'k';
  return num;
};

function generateVideoSchema(video: any) {
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://weblumina.co.uk';
  let thumbnail = video.thumbnail_url || `${siteUrl}/logo.png`;
  if (thumbnail && !thumbnail.startsWith('http')) {
    thumbnail = `${siteUrl}${thumbnail.startsWith('/') ? '' : '/'}${thumbnail}`;
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'VideoObject',
    'name': video.caption || 'Untitled Video',
    'description': video.caption || '',
    'thumbnailUrl': thumbnail,
    'contentUrl': video.video_url,
    'embedUrl': `${siteUrl}/video/${video.id}`,
    'uploadDate': video.created_at,
    'duration': video.duration ? `PT${Math.floor(video.duration / 60)}M${Math.round(video.duration % 60)}S` : undefined,
    'interactionCount': video.views_count || video.likes_count || 0,
    'author': {
      '@type': 'Person',
      'name': video.profiles?.username || 'Anonymous'
    }
  };
}

export default async function VideoDetailPage({ params }: { params: { id: string } }) {
  const video = await getVideoById(params.id);
  const { videos: relatedVideos } = await getVideos();
  const supabase = createServerSupabaseClient();
  const { data: { user } } = await supabase.auth.getUser();
  const isOwner = user?.id === video?.user_id;
  
  const { data: viewerProfile } = user 
    ? await supabase.from('profiles').select('is_premium').eq('id', user.id).single()
    : { data: null };
    
  const canWatch = !video?.is_premium || isOwner || viewerProfile?.is_premium;

  const videoSchema = video ? generateVideoSchema(video) : null;

  if (!video) {
    return (
      <div className={styles.wrapper}>
        <Navbar />
        <Sidebar />
        <div className={styles.mainContent}>
          <h1>Video not found</h1>
        </div>
        <div className={styles.footerWrapper}><Footer /></div>
      </div>
    );
  }

  const tags = video.tags ? video.tags.split(',').map(t => t.trim()).filter(Boolean) : [];

  return (
    <div className={styles.wrapper}>
      {videoSchema && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(videoSchema) }}
        />
      )}
      <Navbar />
      <Sidebar />
      <ViewTracker videoId={params.id} />
      
      <div className={styles.mainContent}>
        <div className={styles.primaryContent}>
          <div className={styles.playerWrapper}>
            <div className={styles.mockPlayer}>
              {canWatch ? (
                video.type === 'image' ? (
                  <img 
                    src={video.video_url} 
                    alt={video.caption || 'Image'} 
                    className={styles.mainImage}
                  />
                ) : (
                  <ModernPlayer 
                    src={video.video_url} 
                    poster={video.thumbnail_url || undefined}
                    renditions={video.renditions}
                    autoPlay
                  />
                )
              ) : (
                <div className={styles.premiumLock}>
                  <div className={styles.lockIcon}>💎</div>
                  <h2>Premium Content</h2>
                  <p>This video is exclusive to premium members.</p>
                  <PremiumUpgradeButton />
                </div>
              )}
            </div>
          </div>

          <div className={styles.videoInfo}>
            <h1 className={styles.title}>{video.caption || 'Untitled Video'}</h1>
            <div className={styles.actionRow}>
              <div className={styles.channelInfo}>
                <Link href={`/actor/${encodeURIComponent(video.profiles?.username || 'Anonymous')}`} className={styles.avatarLink}>
                  <div className={styles.avatar}>
                    {video.profiles?.avatar_url ? (
                      <img src={video.profiles.avatar_url} alt={video.profiles.username || 'Avatar'} className={styles.avatarImg} />
                    ) : (
                      video.profiles?.username?.charAt(0) || 'A'
                    )}
                    
                    {!isOwner && <FollowButton followingId={video.user_id} variant="avatar" />}
                  </div>
                </Link>
                <div>
                  <Link href={`/actor/${encodeURIComponent(video.profiles?.username || 'Anonymous')}`} className={styles.authorLink}>
                    <div className={styles.authorRow}>
                      <h3 className={styles.author}>{video.profiles?.username || 'Anonymous'}</h3>
                      {video.profiles?.is_verified && <img src="/verified-badge.png" alt="Verified" className={styles.verifiedIcon} />}
                    </div>
                  </Link>
                  <p className={styles.subs}>Verified Content Creator</p>
                </div>
              </div>
              
              <ActionButtons 
                videoId={params.id} 
                creatorId={video.user_id}
                initialLikes={video.likes_count} 
                initialComments={video.comments_count}
                isOwner={isOwner}
                onDelete={async () => {
                   'use server'
                   try {
                     if (video.video_url) {
                       const urlObj = new URL(video.video_url);
                       const key = urlObj.pathname.startsWith('/') ? urlObj.pathname.substring(1) : urlObj.pathname;
                       if (key) {
                         await supabase.functions.invoke('r2-manager', {
                           body: { action: 'delete-file', key: key }
                         });
                       }
                     }
                     const { error } = await supabase.from('videos').delete().eq('id', params.id);
                     if (error) throw error;
                     revalidatePath('/');
                     revalidatePath(`/video/${params.id}`);
                     redirect('/');
                   } catch (err) {
                     console.error("Deletion error:", err);
                   }
                }}
              />
            </div>
            


            <CommentSection videoId={params.id} />
          </div>

        </div>

        <aside className={styles.secondaryContent}>
          <h2 className={styles.sideTitle}>Up Next</h2>
          <div className={styles.sideGrid}>
            {relatedVideos.map((v) => (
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
                variant="compact"
              />
            ))}
          </div>
        </aside>
      </div>

      <div className={styles.footerWrapper}>
        <Footer />
      </div>
    </div>
  );
}

