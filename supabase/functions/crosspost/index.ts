// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { TwitterApi } from "npm:twitter-api-v2@1.23.2";
import { AppBskyEmbedImages, BskyAgent, RichText } from "npm:@atproto/api@0.15.27";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

export interface SocialPost {
  title: string;
  pageUrl: string;
  meta: string;
  thumbnailUrl: string | null;
}

async function fetchImageBytes(url: string): Promise<{ buffer: Uint8Array; mimeType: string } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) return null;
    const ab = await res.arrayBuffer();
    if (!ab.byteLength) return null;
    return { buffer: new Uint8Array(ab), mimeType: contentType.split(";")[0].trim() };
  } catch {
    return null;
  }
}

async function postToX(post: SocialPost) {
  const appKey = Deno.env.get("X_API_KEY") || "";
  const appSecret = Deno.env.get("X_API_SECRET") || "";
  const accessToken = Deno.env.get("X_ACCESS_TOKEN") || "";
  const accessSecret = Deno.env.get("X_ACCESS_SECRET") || "";
  if (!appKey || !appSecret || !accessToken || !accessSecret) {
    return { ok: false, error: "X credentials missing" };
  }
  try {
    const client = new TwitterApi({ appKey, appSecret, accessToken, accessSecret });
    const text = `🎬 ${post.title.slice(0, 120)}\n\n${post.meta}\n${post.pageUrl}`.slice(0, 270);
    let mediaIds: string[] | undefined;
    if (post.thumbnailUrl) {
      try {
        const img = await fetchImageBytes(post.thumbnailUrl);
        if (img && img.buffer.byteLength <= 5 * 1024 * 1024) {
          const mediaId = await client.v1.uploadMedia(Buffer.from(img.buffer), { mimeType: img.mimeType });
          mediaIds = [mediaId];
        }
      } catch {}
    }
    await client.v2.tweet({ text, ...(mediaIds ? { media: { media_ids: mediaIds as [string] } } : {}) });
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: error?.message || error };
  }
}

async function postToBluesky(post: SocialPost) {
  const handle = Deno.env.get("BSKY_HANDLE") || "";
  const appPassword = Deno.env.get("BSKY_APP_PASSWORD") || "";
  if (!handle || !appPassword) {
    return { ok: false, error: "Bluesky credentials missing" };
  }
  try {
    const agent = new BskyAgent({ service: "https://bsky.social" });
    await agent.login({ identifier: handle, password: appPassword });
    const rt = new RichText({ text: `🎬 ${post.title.slice(0, 120)}\n\n${post.meta}\n${post.pageUrl}`.slice(0, 290) });
    await rt.detectFacets(agent);
    let embed: any;
    if (post.thumbnailUrl) {
      try {
        const img = await fetchImageBytes(post.thumbnailUrl);
        if (img && img.buffer.byteLength <= 1_000_000) {
          const uploaded = await agent.uploadBlob(Buffer.from(img.buffer), {
            encoding: img.mimeType as any,
          });
          embed = {
            $type: "app.bsky.embed.images",
            images: [{ alt: post.title.slice(0, 200), image: uploaded.data.blob }],
          };
        }
      } catch {}
    }
    await agent.post({
      text: rt.text,
      facets: rt.facets,
      ...(embed ? { embed } : {}),
      labels: {
        $type: "com.atproto.label.defs#selfLabels",
        values: [{ val: "porn" }],
      },
    });
    return { ok: true };
  } catch (error: any) {
    return { ok: false, error: error?.message || error };
  }
}

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { status: 200, headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SITE_URL = (Deno.env.get("SITE_URL") || Deno.env.get("NEXT_PUBLIC_SITE_URL") || "https://lumina.qd.je").replace(/\/$/, "");

    const url = new URL(req.url);
    const authOk = (() => {
      if (!CRON_SECRET) return true;
      const header = req.headers.get("authorization") || "";
      if (header === `Bearer ${CRON_SECRET}`) return true;
      if (url.searchParams.get("secret") === CRON_SECRET) return true;
      return false;
    })();
    if (!authOk) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {}

    let videoId = body?.videoId || url.searchParams.get("videoId") || body?.record?.id || "";
    if (!videoId) {
      return new Response(JSON.stringify({ error: "videoId missing" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = supabaseUrl && serviceKey ? createClient(supabaseUrl, serviceKey) : null;
    let video: any = null;
    if (supabase) {
      const { data, error } = await supabase
        .from("videos")
        .select("id, caption, thumbnail_url, views_count, duration, is_premium, created_at")
        .eq("id", videoId)
        .single();
      if (!error) video = data;
    }
    if (!video && body?.video) video = body.video;

    if (!video) {
      return new Response(JSON.stringify({ error: "video not found or not provided" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    function formatDuration(totalSeconds: number | null): string {
      if (!totalSeconds || totalSeconds <= 0) return "";
      const m = Math.floor(totalSeconds / 60);
      const s = Math.round(totalSeconds % 60)
        .toString()
        .padStart(2, "0");
      return `${m}:${s}`;
    }

    const title = (video.caption || "Untitled Video").trim() || "Untitled Video";
    const pageUrl = body?.pageUrl || `${SITE_URL}/video/${video.id}`;
    const views = video.views_count ?? 0;
    const dur = formatDuration(video.duration);
    const meta = [`👁 ${views} views`, dur ? `⏱ ${dur}` : ""].filter(Boolean).join(" · ");
    const social: SocialPost = {
      title,
      pageUrl,
      meta,
      thumbnailUrl: video.thumbnail_url ?? null,
    };

    const [xRes, bskyRes] = await Promise.all([postToX(social), postToBluesky(social)]);

    return new Response(
      JSON.stringify({
        videoId,
        x: xRes.ok ? "posted" : xRes.error ?? "skipped",
        bluesky: bskyRes.ok ? "posted" : bskyRes.error ?? "skipped",
        xOk: xRes.ok,
        bskyOk: bskyRes.ok,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error?.message || "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
