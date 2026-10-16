import { TwitterApi } from 'twitter-api-v2';
import { AppBskyEmbedImages, BskyAgent, RichText } from '@atproto/api';

export interface SocialPost {
  title: string;
  pageUrl: string;
  meta: string;
  thumbnailUrl: string | null;
}

async function fetchImageBytes(url: string): Promise<{ buffer: Buffer; mimeType: string } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.startsWith('image/')) return null;
    const ab = await res.arrayBuffer();
    if (!ab.byteLength) return null;
    return { buffer: Buffer.from(ab), mimeType: contentType.split(';')[0].trim() };
  } catch {
    return null;
  }
}

// ─── X / Twitter ─────────────────────────────────────────────
// Needs: X_API_KEY, X_API_SECRET, X_ACCESS_TOKEN, X_ACCESS_SECRET
// (developer.x.com app with Read + Write permissions).
// Free tier: 1,500 posts/month — a small daily digest fits easily.
export async function postToX(post: SocialPost): Promise<{ ok: boolean; error?: unknown }> {
  const appKey = process.env.X_API_KEY || '';
  const appSecret = process.env.X_API_SECRET || '';
  const accessToken = process.env.X_ACCESS_TOKEN || '';
  const accessSecret = process.env.X_ACCESS_SECRET || '';
  if (!appKey || !appSecret || !accessToken || !accessSecret) {
    return { ok: false, error: 'X credentials missing' };
  }

  try {
    const client = new TwitterApi({ appKey, appSecret, accessToken, accessSecret });
    const text = `🎬 ${post.title.slice(0, 120)}\n\n${post.meta}\n${post.pageUrl}`.slice(0, 270);

    let mediaIds: string[] | undefined;
    if (post.thumbnailUrl) {
      try {
        const img = await fetchImageBytes(post.thumbnailUrl);
        if (img && img.buffer.byteLength <= 5 * 1024 * 1024) {
          const mediaId = await client.v1.uploadMedia(img.buffer, { mimeType: img.mimeType });
          mediaIds = [mediaId];
        }
      } catch {
        // text-only fallback below
      }
    }

    await client.v2.tweet({ text, ...(mediaIds ? { media: { media_ids: mediaIds as [string] } } : {}) });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : error };
  }
}

// ─── Bluesky ─────────────────────────────────────────────────
// Needs: BSKY_HANDLE + BSKY_APP_PASSWORD (Bluesky Settings → App passwords).
// Adult content is allowed but must carry the 'porn' self-label.
export async function postToBluesky(post: SocialPost): Promise<{ ok: boolean; error?: unknown }> {
  const handle = process.env.BSKY_HANDLE || '';
  const appPassword = process.env.BSKY_APP_PASSWORD || '';
  if (!handle || !appPassword) {
    return { ok: false, error: 'Bluesky credentials missing' };
  }

  try {
    const agent = new BskyAgent({ service: 'https://bsky.social' });
    await agent.login({ identifier: handle, password: appPassword });

    const rt = new RichText({ text: `🎬 ${post.title.slice(0, 120)}\n\n${post.meta}\n${post.pageUrl}`.slice(0, 290) });
    await rt.detectFacets(agent);

    let embed: { $type: 'app.bsky.embed.images'; images: AppBskyEmbedImages.Image[] } | undefined;
    if (post.thumbnailUrl) {
      try {
        const img = await fetchImageBytes(post.thumbnailUrl);
        // Bluesky image blob limit: 1,000,000 bytes.
        if (img && img.buffer.byteLength <= 1_000_000) {
          const uploaded = await agent.uploadBlob(img.buffer, {
            encoding: img.mimeType as 'image/jpeg',
          });
          embed = {
            $type: 'app.bsky.embed.images',
            images: [{ alt: post.title.slice(0, 200), image: uploaded.data.blob }],
          };
        }
      } catch {
        // text-only fallback below
      }
    }

    await agent.post({
      text: rt.text,
      facets: rt.facets,
      ...(embed ? { embed } : {}),
      labels: {
        $type: 'com.atproto.label.defs#selfLabels',
        values: [{ val: 'porn' }],
      },
    });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : error };
  }
}
