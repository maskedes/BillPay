import { MetadataRoute } from 'next';
import { supabase } from '@/lib/supabase';

/**
 * Dynamic Sitemap Generator for BillPay
 * Maps out the root, profiles, and video categories 
 * for maximum search availability.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://lumina.qd.je';

  // 1. Static base routes
  const staticRoutes = [
    '',
    '/settings',
    '/about',
    '/privacy',
    '/terms',
    '/contact',
  ].map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: 'daily' as const,
    priority: route === '' ? 1 : 0.8,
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

    // 4. Common categories and tags for SEO
    const categories = ['Premium', 'Amateur', 'Photos'];
    const popularTags = [
      'Amateur', 'Asian', 'Blowjob', 'Milf', 'POV', 'Creampie', 'Threesome', 
      'Anal', 'Teen', 'Ebony', 'Latina', 'Japanese', 'Hardcore', 'Interracial',
      'Busty', 'Mature', 'Big Ass', 'Big Tits', 'Orgy', 'Bondage', 'Public',
      'Squirt', 'Squirting', 'BDSM', 'Cuckold', 'Gangbang', 'Massage', 'Office',
      'Uniform', 'Doctor', 'Nurse', 'Student', 'Teacher', 'Verified', 'Exclusive',
      'VR', 'VR Porn', '360 Video', 'Full HD', '4K', '60fps', 'Solo', 'Solo Female',
      'Solo Male', 'Double Penetration', 'DP', 'Fisting', 'Footjob', 'Handjob',
      'Deepthroat', 'Facefuck', 'Pornstar', 'Camgirl', 'Live', 'Reality'
    ];

    const categoryRoutes = categories.map((cat) => ({
      url: `${baseUrl}/?category=${encodeURIComponent(cat)}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));

    const tagRoutes = popularTags.map((tag) => ({
      url: `${baseUrl}/?q=${encodeURIComponent(tag)}`,
      lastModified: new Date(),
      changeFrequency: 'weekly' as const,
      priority: 0.5,
    }));

    return [...staticRoutes, ...profileRoutes, ...videoRoutes, ...categoryRoutes, ...tagRoutes];
  } catch (e) {
    return staticRoutes;
  }
}
