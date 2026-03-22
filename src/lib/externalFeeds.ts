import { supabase } from './supabase';

export interface ExternalVideo {
  id: string;
  title: string;
  thumbnail: string;
  url: string;
  duration: string;
  author: string;
  source: string;
  views: string;
}

export async function fetchExternalFeeds(query: string = 'trending'): Promise<ExternalVideo[]> {
  try {
    // Now using our Native Scraper (video-finder) for all external content
    const { data: { session } } = await supabase.auth.getSession();
    const { data, error } = await supabase.functions.invoke('video-finder', {
      headers: {
        Authorization: `Bearer ${session?.access_token}`,
      },
      body: { 
        query
      }
    });

    if (error) throw error;

    if (data && data.results && data.results.length > 0) {
      return data.results
        .filter((item: any) => item.url && item.url !== '#')
        .map((item: any) => ({
          id: item.id || Math.random().toString(36),
          title: item.title || 'Untitled',
          thumbnail: item.thumbnail || '',
          url: item.url,
          duration: item.duration || '00:00',
          source: item.source || 'Scraped',
          author: item.author || item.source || 'Creator',
          views: item.views || '0'
        }));
    }

    // Return empty if no results found to avoid cluttering with mocks
    return [];
  } catch (err) {
    console.warn('Native fetch failed:', err);
    return [];
  }
}

export async function crossCheckVideo(title: string): Promise<ExternalVideo[]> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    const { data, error } = await supabase.functions.invoke('video-finder', {
      headers: {
         Authorization: `Bearer ${session?.access_token}`,
      },
      body: { query: title }
    });

    if (error) throw error;

    return data.results || [];
  } catch (err) {
    console.warn('Native cross-check failed:', err);
    return [];
  }
}
