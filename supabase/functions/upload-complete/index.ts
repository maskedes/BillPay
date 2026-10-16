// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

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
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const SITE_URL = (Deno.env.get("SITE_URL") || Deno.env.get("NEXT_PUBLIC_SITE_URL") || "https://lumina.qd.je").replace(/\/$/, "");
    const R2_PUBLIC_DOMAIN = Deno.env.get("R2_PUBLIC_DOMAIN") || "";
    const R2_BUCKET = Deno.env.get("R2_BUCKET_NAME") || "lumina-videos";
    const R2_ENDPOINT = Deno.env.get("R2_ENDPOINT") || "";
    const AUTO_POST = (Deno.env.get("AUTO_POST_ON_UPLOAD") || "true").toLowerCase() !== "false";
    const CRON_SECRET = Deno.env.get("CRON_SECRET") || "";

    if (!supabaseUrl || !anonKey) {
      return new Response(JSON.stringify({ error: "Missing Supabase env vars" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const supabaseUser = createClient(supabaseUrl, anonKey);
    let userId: string | null = null;

    if (token) {
      const { data, error } = await supabaseUser.auth.getUser(token);
      if (!error && data?.user) userId = data.user.id;
    }
    if (!userId && serviceKey) {
      try {
        const b = await req.json();
        if (b?.userId) userId = b.userId;
      } catch {}
    }
    if (!userId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(supabaseUrl, serviceKey || anonKey);

    let body: any = {};
    try {
      body = await req.json();
    } catch {}

    const objectKey = (body?.objectKey || "").toString().trim();
    const fileName = (body?.fileName || "").toString().trim();
    const caption = (body?.caption || "").toString().trim() || null;
    const description = (body?.description || "").toString().trim() || null;
    const duration = body?.duration ? Number(body.duration) : null;
    const width = body?.width ? Number(body.width) : null;
    const height = body?.height ? Number(body.height) : null;
    const isPremium = Boolean(body?.isPremium);
    const isPrivate = Boolean(body?.isPrivate);
    const tags = Array.isArray(body?.tags) ? body.tags : [];

    if (!objectKey) {
      return new Response(JSON.stringify({ error: "objectKey is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let videoUrl = "";
    if (R2_PUBLIC_DOMAIN) {
      videoUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, "")}/${objectKey}`;
    } else if (R2_ENDPOINT && R2_ENDPOINT.includes("r2.dev")) {
      videoUrl = `${R2_ENDPOINT.replace(/\/$/, "")}/${R2_BUCKET}/${objectKey}`;
    } else {
      videoUrl = `https://${R2_BUCKET}.${R2_ENDPOINT.replace(/^https?:\/\//, "")}/${objectKey}`;
    }

    const { data: video, error: insertErr } = await supabase
      .from("videos")
      .insert({
        user_id: userId,
        caption,
        description,
        video_url: videoUrl,
        thumbnail_url: body?.thumbnailUrl ?? null,
        duration,
        width,
        height,
        is_premium: isPremium,
        is_private: isPrivate,
        status: "ready",
        views_count: 0,
        likes_count: 0,
        storage_key: objectKey,
        file_name: fileName || objectKey.split("/").pop() || null,
        tags,
      })
      .select("id, caption, thumbnail_url, views_count, duration, is_premium, created_at, video_url")
      .single();

    if (insertErr || !video) {
      return new Response(JSON.stringify({ error: insertErr?.message || "Failed to create video" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let telegram: any = null;
    let crosspost: any = null;

    if (AUTO_POST) {
      const fnUrlBase = Deno.env.get("SUPABASE_FUNCTIONS_URL") || `${supabaseUrl}/functions/v1`;
      const authBearer = CRON_SECRET ? `Bearer ${CRON_SECRET}` : undefined;

      try {
        const r = await fetch(`${fnUrlBase}/telegram-post`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(authBearer ? { Authorization: authBearer } : {}),
          },
          body: JSON.stringify({ videoId: video.id }),
        });
        telegram = await r.json().catch(() => ({ ok: r.ok }));
      } catch (e) {
        telegram = { error: String(e) };
      }

      try {
        const r = await fetch(`${fnUrlBase}/crosspost`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...(authBearer ? { Authorization: authBearer } : {}),
          },
          body: JSON.stringify({ videoId: video.id }),
        });
        crosspost = await r.json().catch(() => ({ ok: r.ok }));
      } catch (e) {
        crosspost = { error: String(e) };
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        video: {
          id: video.id,
          video_url: video.video_url,
          caption: video.caption,
        },
        autoPost: AUTO_POST,
        telegram,
        crosspost,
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
