import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { DOMParser } from "https://deno.land/x/deno_dom/deno-dom-wasm.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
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
    const id = link.match(/\/video\.?(\w+)/)?.[1];
    if (id) {
      return { url: `https://www.xvideos.com/embedframe/${id}`, isEmbed: true };
    }
  }
  return { url: link, isEmbed: false };
}

async function scrapePornhub(query: string): Promise<ScrapedVideo[]> {
  try {
    const searchUrl = query === 'trending' 
      ? `https://www.pornhub.com/video`
      : `https://www.pornhub.com/video/search?search=${encodeURIComponent(query)}`;
    
    const res = await fetch(searchUrl, { 
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } 
    });
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    if (!doc) return [];

    const videos: ScrapedVideo[] = [];
    const items = doc.querySelectorAll('li.pcVideoListItem'); 
    
    items.forEach((item: any) => {
      const linkEl = item.querySelector('a[title]');
      const thumbEl = item.querySelector('img.data-medium') || item.querySelector('img');
      const authorEl = item.querySelector('.usernameWrap a') || item.querySelector('.videoAddedBy a');
      const durationEl = item.querySelector('.duration');
      const viewsEl = item.querySelector('.views var');

      if (linkEl) {
        const rawUrl = linkEl.getAttribute('href') || '';
        const absoluteRawUrl = toAbsoluteUrl(rawUrl, 'https://www.pornhub.com');
        const { url: playableUrl, isEmbed } = getPlayableUrl(absoluteRawUrl, 'Pornhub');
        
        // Ensure we get the actual thumbnail URL string
        let thumbUrl = thumbEl?.getAttribute('data-medium') || 
                       thumbEl?.getAttribute('data-src') || 
                       thumbEl?.getAttribute('src') || '';
        
        thumbUrl = toAbsoluteUrl(thumbUrl, 'https://www.pornhub.com');

        videos.push({
          id: item.getAttribute('data-video-vkey') || Math.random().toString(36).substr(2, 9),
          title: linkEl.getAttribute('title') || 'Trending Video',
          url: playableUrl,
          thumbnail: thumbUrl,
          duration: durationEl?.innerText?.trim() || '10:00',
          author: authorEl?.innerText?.trim() || 'Anonymous',
          source: 'Pornhub',
          views: viewsEl?.innerText?.trim() || 'Premium',
          isEmbed: isEmbed
        });
      }
    });
    return videos.slice(0, 10);
  } catch (err) { 
    console.error('PH Scrape error:', err);
    return []; 
  }
}

async function scrapeXVideos(query: string): Promise<ScrapedVideo[]> {
  try {
    const searchUrl = query === 'trending'
      ? `https://www.xvideos.com/`
      : `https://www.xvideos.com/?k=${encodeURIComponent(query)}`;

    const res = await fetch(searchUrl, { 
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36' } 
    });
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    if (!doc) return [];

    const videos: ScrapedVideo[] = [];
    const items = doc.querySelectorAll('.thumb-block');
    
    items.forEach((item: any) => {
      const linkEl = item.querySelector('.thumb a');
      const titleEl = item.querySelector('p a');
      const thumbEl = item.querySelector('.thumb img');
      const authorEl = item.querySelector('.name');
      const durationEl = item.querySelector('.duration');
      const viewsEl = item.querySelector('.views');

      if (linkEl && titleEl) {
        const rawUrl = linkEl.getAttribute('href') || '';
        const absoluteRawUrl = toAbsoluteUrl(rawUrl, 'https://www.xvideos.com');
        const { url: playableUrl, isEmbed } = getPlayableUrl(absoluteRawUrl, 'XVideos');
        
        let thumbUrl = thumbEl?.getAttribute('data-src') || 
                       thumbEl?.getAttribute('src') || '';
        
        thumbUrl = toAbsoluteUrl(thumbUrl, 'https://www.xvideos.com');

        videos.push({
          id: item.getAttribute('id') || Math.random().toString(36).substr(2, 9),
          title: titleEl.innerText.trim(),
          url: playableUrl,
          thumbnail: thumbUrl,
          duration: durationEl?.innerText?.trim() || '08:30',
          author: authorEl?.innerText?.trim() || 'Verified Creator',
          source: 'XVideos',
          views: viewsEl?.innerText?.trim() || 'Top',
          isEmbed: isEmbed
        });
      }
    });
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

    // Parallel fetch
    const [phResults, xvResults] = await Promise.all([
      scrapePornhub(searchTarget),
      scrapeXVideos(searchTarget)
    ]);

    const combined = [...phResults, ...xvResults];

    return new Response(JSON.stringify({ 
      source: 'Native Global Scraper',
      query: searchTarget,
      results: combined,
      count: combined.length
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
