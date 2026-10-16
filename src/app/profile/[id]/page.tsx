import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import VideoCard from '@/components/video/VideoCard';
import { supabase } from '@/lib/supabase';
import { createServerSupabaseClient } from '@/lib/supabaseServer';
import { getLikedVideos } from '@/lib/videoService';
import { CheckCircle2, Users, Play, Heart, Settings } from 'lucide-react';
import AccountSettingsCard from '@/components/video/AccountSettingsCard';
import Footer from '@/components/layout/Footer';
import Link from 'next/link';
import styles from './Profile.module.css';

export const dynamic = 'force-dynamic';

async function getProfile(id: string) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', id)
    .single();
    
  if (error) return null;
  return data;
}

export async function generateMetadata({ params }: { params: { id: string } }): Promise<Metadata> {
  const profile = await getProfile(params.id);
  const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://lumina.qd.je';
  const canonical = `${siteUrl}/profile/${params.id}`;

  if (!profile) {
    return {
      title: 'Profile not found',
      robots: { index: false, follow: false },
    };
  }

  const username = profile.username || 'Anonymous Creator';
  const title = `${username} — Creator Profile`;
  const description = `Watch videos from ${username} on Lumina Pornz. Browse their uploads, likes and profile on our premium adult streaming platform.`;

  let avatar = profile.avatar_url || '';
  if (avatar && !avatar.startsWith('http')) {
    avatar = `${siteUrl}${avatar.startsWith('/') ? '' : '/'}${avatar}`;
  }
  if (!avatar) avatar = `${siteUrl}/logo.png`;

  return {
    title,
    description,
    keywords: [username, `${username} videos`, 'creator profile', 'adult videos', 'lumina pornz'],
    alternates: { canonical },
    openGraph: {
      type: 'profile',
      url: canonical,
      title: `${title} | Lumina Pornz`,
      description,
      images: [avatar],
    },
  };
}

async function getProfileVideos(id: string) {
  const { data, error } = await supabase
    .from('videos')
    .select('*')
    .eq('user_id', id)
    .order('created_at', { ascending: false });
    
  if (error) return [];
  return data || [];
}

export default async function ProfilePage({ 
  params,
  searchParams
}: { 
  params: { id: string },
  searchParams: { tab?: string }
}) {
  const profile = await getProfile(params.id);
  const currentTab = searchParams.tab || 'videos';
  
  let videos = [];
  if (currentTab === 'liked') {
    videos = await getLikedVideos(params.id);
  } else {
    videos = await getProfileVideos(params.id);
  }

  const { data: { user: authUser } } = await createServerSupabaseClient().auth.getUser();
  const isOwnProfile = authUser?.id === params.id;

  if (!profile) {
    return (
      <div className={styles.wrapper}>
        <Navbar />
        <div className={styles.container}>
          <h1>Profile not found</h1>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.mainContent}>
        <Sidebar />
        <div className={styles.container}>
          <div className={styles.header}>
            <div className={styles.banner}>
              <div className={styles.avatarLarge}>
                {profile.avatar_url ? (
                   <img src={profile.avatar_url} alt={profile.username} />
                ) : (
                   profile.username?.charAt(0) || '?'
                )}
              </div>
            </div>
            
            <div className={styles.profileInfo}>
              <div className={styles.nameRow}>
                <h1>{profile.username || 'Anonymous Creator'}</h1>
                {profile.is_verified && <CheckCircle2 size={24} className={styles.verified} />}
                {!isOwnProfile && <button className="premium-btn">FOLLOW</button>}
                {isOwnProfile && (
                  <div className={styles.ownerActions}>
                    <button className={styles.editBtn}>EDIT PROFILE</button>
                    <Link href="/settings" className={styles.profileSettingsBtn} title="Account Settings" aria-label="Account Settings">
                      <Settings size={20} />
                    </Link>
                  </div>
                )}
              </div>
              
              <div className={styles.statsRow}>
                <div className={styles.statChip}>
                  <Users size={18} />
                  <span>{profile.follower_count || 0} Followers</span>
                </div>
                <div className={styles.statChip}>
                  <Play size={18} />
                  <span>{videos.length} {currentTab === 'liked' ? 'Likes' : 'Videos'}</span>
                </div>
                <div className={styles.statChip}>
                  <Heart size={18} />
                  <span>{profile.following_count || 0} Following</span>
                </div>
              </div>
              
              <div className={styles.bio}>
                <p>{profile.bio || "This creator hasn't added a bio yet."}</p>
              </div>

              {isOwnProfile && (
                <AccountSettingsCard 
                  username={profile.username} 
                  isVerified={profile.is_verified}
                  hasPhoneVerified={!!profile.verified_phone}
                />
              )}
            </div>
          </div>

          <div className={styles.tabs}>
            <Link 
              href={`/profile/${params.id}`} 
              className={currentTab === 'videos' ? styles.tabActive : styles.tab}
            >
              Videos
            </Link>
            <Link 
              href={`/profile/${params.id}?tab=liked`} 
              className={currentTab === 'liked' ? styles.tabActive : styles.tab}
            >
              Liked Clips
            </Link>
          </div>

          <div className={styles.videoGrid}>
            {videos.map((video) => (
              <VideoCard 
                key={video.id}
                id={video.id}
                thumbnail={video.thumbnail_url || 'https://images.unsplash.com/photo-1614850523296-e8c041de24c6?q=80&w=1000&auto=format&fit=crop'}
                videoUrl={video.video_url}
                duration="00:00"
                title={video.caption || 'Untitled Content'}
                author={video.profiles?.username || 'Anonymous'}
                views={`${video.views_count || video.likes_count || 0}`}
                postedAt={new Date(video.created_at).toLocaleDateString()}
                verified={video.profiles?.is_verified || false}
              />
            ))}
            
            {videos.length === 0 && (
              <div className={styles.emptyState}>
                <p>No {currentTab === 'liked' ? 'liked clips' : 'videos'} found.</p>
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
