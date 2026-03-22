import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import { DOMParser } from "https://deno.land/x/deno_dom/deno-dom-wasm.ts";

const APP_URL = Deno.env.get('APP_URL') || '*';

const corsHeaders = {
  'Access-Control-Allow-Origin': APP_URL,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface ScrapedVideo {
  id: string;
  title: string;
  url: string;
  thumbnail: string;
  duration: string;
  source: string;
  views: string;
  author: string;
  isEmbed?: boolean;
}

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.1 Mobile/15E148 Safari/604.1'
];

function getSecureHeaders(referer: string) {
  const ua = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
  return {
    'User-Agent': ua,
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Referer': referer,
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'same-origin',
    'Pragma': 'no-cache',
    'Cache-Control': 'no-cache'
  };
}

// Global timeout to prevent hanging functions
async function fetchWithTimeout(url: string, options: any = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal
    });
    return response;
  } finally {
    clearTimeout(id);
  }
}

function toAbsoluteUrl(url: string, baseUrl: string): string {
  if (!url) return url;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${baseUrl}${url}`;
  return `${baseUrl}/${url}`;
}

function getPlayableUrl(link: string, source: string): { url: string, isEmbed: boolean } {
  if (source === 'Pornhub' && link.includes('view_video.php?viewkey=')) {
    const key = link.split('viewkey=')[1]?.split('&')[0]?.split('#')[0];
    return { url: `https://www.pornhub.com/embed/${key}`, isEmbed: true };
  }
  if (source === 'XVideos' && link.includes('/video')) {
    const idMatch = link.match(/\/video(\d+)/);
    const id = idMatch ? idMatch[1] : null;
    if (id) {
      return { url: `https://www.xvideos.com/embedframe/${id}`, isEmbed: true };
    }
  }
  return { url: link, isEmbed: false };
}

async function scrapePornhub(query: string): Promise<ScrapedVideo[]> {
  try {
    // RSS is much more stable than DOM parsing
    const searchUrl = query === 'trending' 
      ? `https://www.pornhub.com/video/rss`
      : `https://www.pornhub.com/video/rss?search=${encodeURIComponent(query)}`;
    
    console.log(`Fetching PH RSS: ${searchUrl}`);
    const res = await fetchWithTimeout(searchUrl, { 
      headers: getSecureHeaders('https://www.pornhub.com/')
    });
    
    if (!res.ok) throw new Error(`PH Request failed: ${res.status}`);
    const xml = await res.text();
    const doc = new DOMParser().parseFromString(xml, "text/xml"); // Parse as XML
    if (!doc) return [];

    const videos: ScrapedVideo[] = [];
    const items = doc.querySelectorAll('item'); 
    
    items.forEach((item: any) => {
      const title = item.querySelector('title')?.innerText || '';
      const link = item.querySelector('link')?.innerText || '';
      const { url: playableUrl, isEmbed } = getPlayableUrl(link, 'Pornhub');
      
      // RSS often includes thumbnail in media:content or description
      const mediaContent = item.querySelector('media\\:thumbnail') || item.querySelector('media\\:content');
      const thumbnailAttr = mediaContent?.getAttribute('url') || '';

      const videoId = link.split('viewkey=')[1]?.split('&')[0] || '';
      if (!videoId) return;

      videos.push({
        id: videoId,
        title: title,
        url: playableUrl,
        thumbnail: thumbnailAttr,
        duration: '10:00', // RSS often misses duration, we can estimate or leave as placeholder
        author: 'Verified PH User',
        source: 'Pornhub',
        views: 'Premium',
        isEmbed: isEmbed
      });
    });

    // Fallback if RSS is empty (some regions block RSS)
    if (videos.length === 0) {
       console.log("PH RSS empty, checking DOM fallback...");
       const htmlRes = await fetchWithTimeout(query === 'trending' ? 'https://www.pornhub.com/video' : `https://www.pornhub.com/video/search?search=${encodeURIComponent(query)}`, {
         headers: getSecureHeaders('https://www.pornhub.com/')
       });
       if (htmlRes.ok) {
         const html = await htmlRes.text();
         const htmlDoc = new DOMParser().parseFromString(html, "text/html");
         if (htmlDoc) {
           const items = htmlDoc.querySelectorAll('li.pcVideoListItem');
           items.forEach((item: any) => {
             const linkEl = item.querySelector('a[title]');
             const thumbEl = item.querySelector('img');
             if (linkEl) {
               const rawUrl = toAbsoluteUrl(linkEl.getAttribute('href') || '', 'https://www.pornhub.com');
               const { url: playableUrl, isEmbed } = getPlayableUrl(rawUrl, 'Pornhub');
               const thumbUrl = thumbEl?.getAttribute('data-medium') || 
                                thumbEl?.getAttribute('data-src') || 
                                thumbEl?.getAttribute('data-thumb_url') ||
                                thumbEl?.getAttribute('src') || '';
               
               const videoId = item.getAttribute('data-video-vkey') || '';
               if (!videoId) return;

               videos.push({
                 id: videoId,
                 title: linkEl.getAttribute('title') || 'Trending Video',
                 url: playableUrl,
                 thumbnail: toAbsoluteUrl(thumbUrl, 'https://www.pornhub.com'),
                 duration: item.querySelector('.duration')?.innerText?.trim() || '10:00',
                 author: item.querySelector('.usernameWrap')?.innerText?.trim() || 'Verified PH User',
                 source: 'Pornhub',
                 views: 'Premium',
                 isEmbed: isEmbed
               });
             }
           });
         }
       }
    }

    return videos.slice(0, 10);
  } catch (err) { 
    console.error('PH Scrape error:', err);
    return []; 
  }
}

async function scrapeXVideos(query: string): Promise<ScrapedVideo[]> {
  try {
    const searchUrl = query === 'trending'
      ? `https://www.xvideos.com/rss/all.xml`
      : `https://www.xvideos.com/rss/search?k=${encodeURIComponent(query)}`;

    console.log(`Fetching XV RSS: ${searchUrl}`);
    const res = await fetchWithTimeout(searchUrl, { 
      headers: getSecureHeaders('https://www.xvideos.com/')
    });
    
    if (!res.ok) throw new Error(`XV Request failed: ${res.status}`);
    const xml = await res.text();
    const doc = new DOMParser().parseFromString(xml, "text/xml");
    if (!doc) return [];

    const videos: ScrapedVideo[] = [];
    const items = doc.querySelectorAll('item');
    
    items.forEach((item: any) => {
      const title = item.querySelector('title')?.innerText || '';
      const link = item.querySelector('link')?.innerText || '';
      const description = item.querySelector('description')?.innerText || '';
      const { url: playableUrl, isEmbed } = getPlayableUrl(link, 'XVideos');
      
      // XV often has thumbnail in description or media:content
      const mediaContent = item.querySelector('media\\:content');
      const thumbnail = mediaContent?.getAttribute('url') || '';

      const idMatch = link.match(/\/video(\d+)/);
      const videoId = idMatch ? idMatch[1] : '';
      if (!videoId) return;

      videos.push({
        id: videoId,
        title: title,
        url: playableUrl,
        thumbnail: thumbnail,
        duration: '09:45',
        author: 'Verified XV Artist',
        source: 'XVideos',
        views: 'Top Monthly',
        isEmbed: isEmbed
      });
    });

    if (videos.length === 0) {
      console.log("XV RSS empty, checking for DOM fallback...");
      const htmlRes = await fetchWithTimeout(query === 'trending' ? 'https://www.xvideos.com/' : `https://www.xvideos.com/?k=${encodeURIComponent(query)}`, {
        headers: getSecureHeaders('https://www.xvideos.com/')
      });
      if (htmlRes.ok) {
        const html = await htmlRes.text();
        const htmlDoc = new DOMParser().parseFromString(html, "text/html");
        if (htmlDoc) {
          const items = htmlDoc.querySelectorAll('.thumb-block');
          items.forEach((item: any) => {
            const linkEl = item.querySelector('.thumb a');
            const thumbEl = item.querySelector('.thumb img');
            if (linkEl) {
              const rawUrl = toAbsoluteUrl(linkEl.getAttribute('href') || '', 'https://www.xvideos.com');
              const { url: playableUrl, isEmbed } = getPlayableUrl(rawUrl, 'XVideos');
              const thumbUrl = thumbEl?.getAttribute('data-src') || 
                               thumbEl?.getAttribute('data-medium') || 
                               thumbEl?.getAttribute('data-thumb_url') ||
                               thumbEl?.getAttribute('src') || '';
              
              const videoId = item.getAttribute('id') || '';
              if (!videoId) return;

              videos.push({
                id: videoId,
                title: linkEl.querySelector('img')?.getAttribute('title') || 'Trending Video',
                url: playableUrl,
                thumbnail: toAbsoluteUrl(thumbUrl, 'https://www.xvideos.com'),
                duration: item.querySelector('.duration')?.innerText?.trim() || '08:30',
                author: 'Verified XV Creator',
                source: 'XVideos',
                views: 'Top Monthly',
                isEmbed: isEmbed
              });
            }
          });
        }
      }
    }

    return videos.slice(0, 10);
  } catch (err) {
    console.error('XV Scrape error:', err);
    return [];
  }
}

serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { query } = await req.json()
    const searchTarget = query || 'trending';

    // 1. Initialize Supabase Admin for cache access
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // 2. Check Cache First (Limit search costs + Avoid IP bans)
    const { data: cached } = await supabaseAdmin
      .from('video_search_cache')
      .select('results')
      .eq('query_key', searchTarget)
      .gt('expires_at', new Date().toISOString())
      .single();

    if (cached) {
      console.log(`Cache Hit for: ${searchTarget}`);
      return new Response(JSON.stringify({ 
        source: 'Smart Cache (Reliability Engine)',
        query: searchTarget,
        results: cached.results,
        count: cached.results.length
      }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    // 3. Cache Miss - Execute scrape with staggered jitter
    console.log(`Cache Miss for: ${searchTarget}. Fetching fresh results.`);
    await new Promise(r => setTimeout(r, Math.random() * 500)); // Add jitter

    // Stagger search to avoid double burst from same IP
    const [phResults, xvResults] = await Promise.all([
      scrapePornhub(searchTarget),
      (() => new Promise(r => setTimeout(r, 200)).then(() => scrapeXVideos(searchTarget)))()
    ]);

    // 4. Deduplicate results by URL (same video may appear in multiple sources)
    const combined = [...phResults, ...xvResults];
    const uniqueMap = new Map();
    combined.forEach(v => uniqueMap.set(v.url, v));
    const finalResults = Array.from(uniqueMap.values());

    // 5. Update Cache (for 30 minutes)
    if (finalResults.length > 0) {
      const expiry = new Date();
      expiry.setMinutes(expiry.getMinutes() + 30);
      
      await supabaseAdmin
        .from('video_search_cache')
        .upsert({
          query_key: searchTarget,
          results: finalResults,
          expires_at: expiry.toISOString()
        }, { onConflict: 'query_key' });
    }

    return new Response(JSON.stringify({ 
      source: 'Native Global Scraper',
      query: searchTarget,
      results: finalResults,
      count: finalResults.length
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })

  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    })
  }
})
