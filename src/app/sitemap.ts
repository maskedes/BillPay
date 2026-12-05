import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';

/**
 * Dynamic Sitemap Generator for BillPay
 * Maps out the root, profiles, and video categories 
 * for maximum search availability.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://weblumina.co.uk';

  // 1. Static base routes (only indexable pages — settings/login/account are noindex).
  const staticRoutes = [
    { path: '', priority: 1, changeFrequency: 'daily' as const },
    { path: '/about', priority: 0.8, changeFrequency: 'monthly' as const },
    { path: '/live', priority: 0.9, changeFrequency: 'daily' as const },
    { path: '/upload', priority: 0.8, changeFrequency: 'weekly' as const },
    { path: '/countries', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/billing', priority: 0.7, changeFrequency: 'monthly' as const },
    { path: '/privacy', priority: 0.3, changeFrequency: 'yearly' as const },
    { path: '/terms', priority: 0.3, changeFrequency: 'yearly' as const },
    { path: '/cookies', priority: 0.3, changeFrequency: 'yearly' as const },
    { path: '/contact', priority: 0.5, changeFrequency: 'yearly' as const },
  ].map(({ path, priority, changeFrequency }) => ({
    url: `${baseUrl}${path}`,
    lastModified: new Date(),
    changeFrequency,
    priority,
  }));

  try {
    // 2. Fetch profiles for dynamic inclusion
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, updated_at')
      .limit(500); 
    
    const profileRoutes = (profiles || []).map((p) => ({
      url: `${baseUrl}/profile/${p.id}`,
      lastModified: new Date(p.updated_at || Date.now()),
      changeFrequency: 'weekly' as const,
      priority: 0.6,
    }));

    // 3. Fetch videos for dynamic inclusion
    const { data: videos } = await supabase
      .from('videos')
      .select('id, created_at')
      .order('created_at', { ascending: false })
      .limit(1000);

    const videoRoutes = (videos || []).map((v) => ({
      url: `${baseUrl}/video/${v.id}`,
      lastModified: new Date(v.created_at),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    }));

    // Search-result and query URLs (e.g. `/?q=...`, `/?sortBy=...`) are intentionally
    // excluded — they are noindex and poor indexing candidates.
    return [...staticRoutes, ...profileRoutes, ...videoRoutes];
  } catch (e) {
    return staticRoutes;
  }
}
