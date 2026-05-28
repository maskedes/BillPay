import { NextResponse } from 'next/server';
import { getVideos, SortOption } from '@/lib/videoService';
import { fetchExternalFeeds } from '@/lib/externalFeeds';

export async function POST(request: Request) {
  try {
    const { cursor, filters, showExternal } = await request.json();
    const { sortBy, category, q, type, limit = 20 } = filters || {};

    // 1. Fetch Local Videos
    const { videos: localVideos } = await getVideos(
      sortBy as SortOption,
      category,
      q,
      limit,
      cursor?.createdAt,
      cursor?.id,
      (type === 'video' || type === 'image') ? type : undefined
    );

    // 2. Fetch External if needed
    let externalVideos: any[] = [];
    if (showExternal && !category && !q && (!type || type === 'video')) {
      const extData = await fetchExternalFeeds(q || 'trending');
      externalVideos = extData.map(ext => ({
        id: ext.id,
        user_id: 'external',
        video_url: ext.url,
        thumbnail_url: ext.thumbnail,
        caption: ext.title,
        duration: null,
        category: null,
        type: 'video',
        likes_count: 0,
        comments_count: 0,
        is_external: true,
        external_source: ext.source,
        author_name: ext.author,
        created_at: new Date().toISOString(),
        profiles: {
          username: ext.author,
          avatar_url: null,
          is_verified: true
        }
      }));
    }

    // Combine and return
    return NextResponse.json([...localVideos, ...externalVideos]);
  } catch (error) {
    console.error("Feed API Error:", error);
    return NextResponse.json({ error: 'Failed to fetch feed' }, { status: 500 });
  }
}
