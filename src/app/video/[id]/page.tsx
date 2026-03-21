import Navbar from '@/components/layout/Navbar';
import VideoCard from '@/components/video/VideoCard';
import { getVideos, getVideoById } from '@/lib/videoService';
import { ThumbsUp, ThumbsDown, Share2, MoreHorizontal, CheckCircle2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import Tags from '@/components/ui/Tags';
import Link from 'next/link';
import ViewTracker from '@/components/video/ViewTracker';
import FollowButton from '@/components/video/FollowButton';
import CommentSection from '@/components/video/CommentSection';
import ActionButtons from '@/components/video/ActionButtons';
import PremiumUpgradeButton from '@/components/video/PremiumUpgradeButton';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import styles from './VideoDetail.module.css';

export const dynamic = 'force-dynamic';

const formatCount = (num: number) => {
  if (num >= 1000000) return (num / 1000000) % 1 === 0 ? (num / 1000000) + 'm' : (num / 1000000).toFixed(1) + 'm';
  if (num >= 1000) return (num / 1000) % 1 === 0 ? (num / 1000) + 'k' : (num / 1000).toFixed(1) + 'k';
  return num;
};

export default async function VideoDetailPage({ params }: { params: { id: string } }) {
  const video = await getVideoById(params.id);
  const { videos: relatedVideos } = await getVideos();
  const { data: { user } } = await supabase.auth.getUser();
  const isOwner = user?.id === video?.user_id;
  
  // Fetch viewer profile to check premium status
  const { data: viewerProfile } = user 
    ? await supabase.from('profiles').select('is_premium').eq('id', user.id).single()
    : { data: null };
    
  const canWatch = !video?.is_premium || isOwner || viewerProfile?.is_premium;

  if (!video) {
    return (
      <div className={styles.wrapper}>
        <Navbar />
        <div className={styles.mainContent}>
          <h1>Video not found</h1>
        </div>
      </div>
    );
  }

  // Server Action for deletion
  async function deleteVideo() {
    "use server";
    const { error } = await supabase.from('videos').delete().eq('id', params.id);
    if (!error) {
       // Redirect logic would go here, usually using redirect from next/navigation
    }
  }

  const mockTags = ['Exclusive', 'Trending', 'HighDef', 'Premium', 'Cinematic', 'VisualArt'];

  return (
    <div className={styles.wrapper}>
      <Navbar />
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
                  <video 
                    src={video.video_url} 
                    controls 
                    autoPlay
                    muted
                    playsInline
                    className={styles.mainVideo}
                    poster={video.thumbnail_url || undefined}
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
              <div className={styles.leftActions}>
                <div className={styles.channelInfo}>
                  <Link href={`/actor/${encodeURIComponent(video.profiles?.username || 'Anonymous')}`} className={styles.avatarLink}>
                    <div className={styles.avatar}>
                      {video.profiles?.avatar_url ? (
                        <img src={video.profiles.avatar_url} alt={video.profiles.username || 'Avatar'} className={styles.avatarImg} />
                      ) : (
                        video.profiles?.username?.charAt(0) || 'A'
                      )}
                      {video.profiles?.is_verified && (
                        <div className={styles.avatarVerifiedBadge}>
                          <CheckCircle2 size={10} fill="var(--accent)" color="white" />
                        </div>
                      )}
                    </div>
                  </Link>
                  <div>
                    <Link href={`/actor/${encodeURIComponent(video.profiles?.username || 'Anonymous')}`} className={styles.authorLink}>
                      <div className={styles.authorRow}>
                        <h3 className={styles.author}>{video.profiles?.username || 'Anonymous'}</h3>
                        {video.profiles?.is_verified && <CheckCircle2 size={16} className={styles.verifiedIcon} />}
                      </div>
                    </Link>
                    <p className={styles.subs}>Verified Content Creator</p>
                  </div>
                </div>
                {!isOwner && <FollowButton followingId={video.user_id} />}
              </div>
              
              <ActionButtons 
                videoId={params.id} 
                creatorId={video.user_id}
                initialLikes={video.likes_count} 
                isOwner={isOwner}
                onDelete={async () => {
                   'use server'
                   try {
                     // 1. Delete from R2 storage first to prevent auto-sync restore
                     if (video.video_url) {
                       const urlObj = new URL(video.video_url);
                       const key = urlObj.pathname.startsWith('/') ? urlObj.pathname.substring(1) : urlObj.pathname;
                       
                       if (key) {
                         await supabase.functions.invoke('r2-manager', {
                           body: { action: 'delete-file', key: key }
                         });
                       }
                     }

                     // 2. Clear from database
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
            
            <div className={styles.descriptionBox}>
              <div className={styles.meta}>
                <span>{formatCount(video.likes_count)} likes</span>
                <span>{new Date(video.created_at).toLocaleDateString()}</span>
              </div>
              <Tags tags={mockTags} />
              <p className={styles.description}>
                {video.caption || 'No description provided.'}
              </p>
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
                views={v.views_count || 0}
                postedAt={new Date(v.created_at).toLocaleDateString()}
                verified={v.profiles?.is_verified}
                isPremium={v.is_premium}
              />
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
