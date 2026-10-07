import { supabase } from './supabase';
import { unstable_cache } from 'next/cache';

export interface Video {
  id: string;
  user_id: string;
  video_url: string;
  thumbnail_url: string | null;
  caption: string | null;
  duration: number | null;
  category: string | null;
  type: 'video' | 'image';
  likes_count: number;
  comments_count: number;
  views_count?: number;
  is_premium?: boolean;
  is_external?: boolean;
  external_url?: string;
  external_source?: string;
  author_name?: string;
  created_at: string;
  tags: string | null;
  subtags: string | null;
  profiles?: {
    username: string | null;
    avatar_url: string | null;
    is_verified?: boolean;
  };
  /** Pre-transcoded 480p/720p/1080p files (JSONB column, nullable). */
  renditions?: {
    480?: string;
    720?: string;
    1080?: string;
  } | null;
}

export type SortOption = 'newest' | 'oldest' | 'longest' | 'shortest';

export const getVideos = unstable_cache(
  async (
    sortBy: SortOption = 'newest', 
    category?: string, 
    search?: string,
    limit: number = 48,
    lastCreatedAt?: string,
    lastId?: string,
    type?: 'video' | 'image',
    page?: number
  ) => {
    let query = supabase
      .from('videos')
      .select(`
        *,
        profiles:user_id (
          username,
          avatar_url,
          is_verified
        )
      `, { count: 'exact' });

    if (category) {
      query = query.eq('category', category);
    }

    if (search && search.trim().length > 0) {
      query = query.or(`caption.ilike.%${search}%,category.ilike.%${search}%,tags.ilike.%${search}%`);
    }
    
    // Default to videos only unless images are explicitly requested
    if (type === 'image') {
      query = query.eq('type', 'image');
    } else {
      query = query.eq('type', 'video');
    }

    if (sortBy === 'newest') {
      query = query.order('created_at', { ascending: false });
    } else if (sortBy === 'oldest') {
      query = query.order('created_at', { ascending: true });
    } else if (sortBy === 'longest') {
      query = query.order('duration', { ascending: false });
    } else if (sortBy === 'shortest') {
      query = query.order('duration', { ascending: true });
    }

    // Cursor-based pagination (for infinite scroll)
    if (lastCreatedAt) {
      if (sortBy === 'newest') {
        query = query.lt('created_at', lastCreatedAt);
      } else if (sortBy === 'oldest') {
        query = query.gt('created_at', lastCreatedAt);
      }
    }

    // Offset-based pagination (for page navigation)
    if (page !== undefined && page > 0) {
      const from = page * limit;
      const to = from + limit - 1;
      query = query.range(from, to);
    } else {
      query = query.limit(limit);
    }

    const { data, error, count } = await query;

    if (error) {
      console.error('Error fetching videos:', error);
      return { videos: [], count: 0 };
    }

    return { 
      videos: (data as Video[]) || [], 
      count: count || 0 
    };
  },
  ['videos-grid'],
  { revalidate: 60, tags: ['videos-v2'] }
);

export async function getVideoById(id: string) {
  const { data, error } = await supabase
    .from('videos')
    .select(`
      *,
      profiles:user_id (
        username,
        avatar_url,
        is_verified
      )
    `)
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching video:', error);
    return null;
  }

  return data as Video;
}

export async function getLikedVideos(userId: string) {
  const { data, error } = await supabase
    .from('likes')
    .select(`
      video:video_id (
        *,
        profiles:user_id (
          username,
          avatar_url,
          is_verified
        )
      )
    `)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching liked videos:', error);
    return [];
  }

  // @ts-ignore
  return (data || []).map(item => (item as any).video) as Video[];
}

export async function getVideosByUsername(username: string) {
  const { data, error } = await supabase
    .from('videos')
    .select(`
      *,
      profiles!inner(username, avatar_url, is_verified)
    `)
    .eq('profiles.username', username)
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching creator videos:', error);
    return [];
  }

  return data as Video[];
}

export async function getTopCreators(limit: number = 10) {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('is_creator', true)
    .order('follower_count', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching top creators:', error);
    return [];
  }

  return data;
}
