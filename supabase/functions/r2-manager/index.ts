// @ts-nocheck — This file runs on Supabase's Deno runtime, not Node.js.
// IDE errors for Deno globals and URL imports are expected and do not affect deployment.
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { S3Client, PutObjectCommand, ListObjectsV2Command, DeleteObjectCommand, GetObjectCommand } from "npm:@aws-sdk/client-s3@3.540.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.540.0";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const r2Endpoint = Deno.env.get("R2_ENDPOINT");
    const r2AccessKeyId = Deno.env.get("R2_ACCESS_KEY_ID");
    const r2SecretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY");
    const bucketName = Deno.env.get("R2_BUCKET_NAME");
    const publicDomain = Deno.env.get("R2_PUBLIC_DOMAIN");

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase environment variables");
    }

    if (!r2Endpoint || !r2AccessKeyId || !r2SecretAccessKey || !bucketName || !publicDomain) {
      throw new Error("Missing R2 environment variables");
    }

    const authHeader = req.headers.get("Authorization");
    const body = await req.json();
    const { action, fileName, contentType, bucketType, key: fileKey } = body ?? {};

    // Create a service client for background/system tasks
    const serviceClient = createClient(supabaseUrl, supabaseServiceKey);

    // For specific user actions, we still need a user-scoped client
    let user = null;
    let supabaseClient = serviceClient;

    const apiKey = req.headers.get("apikey");
    const internalSecret = "LUMINA_INTERNAL_SYNC_SECRET_2026";
    const isServiceKey = 
      (authHeader?.replace("Bearer ", "").trim() === supabaseServiceKey) || 
      (apiKey === supabaseServiceKey) ||
      (authHeader?.replace("Bearer ", "").trim() === internalSecret) ||
      (apiKey === internalSecret) ||
      (body.internalSecret === internalSecret);

    if (authHeader?.startsWith("Bearer ") && !isServiceKey) {
      const token = authHeader.replace("Bearer ", "").trim();
      const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: { user: authUser } } = await userClient.auth.getUser(token);
      user = authUser;
      if (user) supabaseClient = userClient;
    }

    // Protection: get-upload-url and sync-videos MUST have a user OR be service key
    if ((action === "get-upload-url" || action === "sync-videos") && !user && !isServiceKey) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const isAvatar = bucketType === "avatar";
    const isAttachment = bucketType === "attachment";
    
    const targetBucket = isAvatar 
      ? (Deno.env.get("R2_AVATAR_BUCKET_NAME") || "avatars")
      : isAttachment
      ? (Deno.env.get("R2_ATTACHMENT_BUCKET_NAME") || "attachment")
      : bucketName;
      
    const targetDomain = isAvatar
      ? (Deno.env.get("R2_AVATAR_PUBLIC_DOMAIN") || "https://pub-cc63c55dfcef40758c51cbe77cfd88a1.r2.dev")
      : isAttachment
      ? (Deno.env.get("R2_ATTACHMENT_PUBLIC_DOMAIN") || "https://pub-your-attachment-domain.r2.dev")
      : publicDomain;

    const s3Client = new S3Client({
      region: "auto",
      endpoint: r2Endpoint,
      credentials: {
        accessKeyId: r2AccessKeyId,
        secretAccessKey: r2SecretAccessKey,
      },
    });

    if (action === "get-upload-url") {
      if (!fileName || !contentType) {
        return new Response(
          JSON.stringify({ error: "fileName and contentType are required" }),
          {
            status: 400,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const fileExt = String(fileName).includes(".")
        ? String(fileName).split(".").pop()
        : "bin";

      const randomPart = crypto.randomUUID();
      const ownerId = user?.id || "system";
      const key = isAvatar 
        ? `avatars/${ownerId}/${Date.now()}-${randomPart}.${fileExt}`
        : `uploads/${ownerId}/${Date.now()}-${randomPart}.${fileExt}`;

      const command = new PutObjectCommand({
        Bucket: targetBucket,
        Key: key,
        ContentType: contentType,
      });

      const signedUrl = await getSignedUrl(s3Client, command, { expiresIn: 3600 });
      const publicUrl = `${targetDomain.replace(/\/$/, "")}/${key}`;

      return new Response(
        JSON.stringify({ signedUrl, publicUrl, key }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }
    
    if (action === "delete-file") {
      if (!fileKey) {
        return new Response(
          JSON.stringify({ error: "key is required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }

      try {
        const deleteCommand = new DeleteObjectCommand({
          Bucket: targetBucket,
          Key: fileKey,
        });
        await s3Client.send(deleteCommand);
        
        return new Response(
          JSON.stringify({ message: "File deleted successfully" }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      } catch (err) {
        return new Response(
          JSON.stringify({ error: err.message }),
          { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    if (action === "r2-event") {
      // Webhook handler for Cloudflare R2 Event Notifications
      // Called by the Cloudflare Queue consumer worker when objects are created/deleted in R2
      const { eventType, objectKey, objectSize, etag } = body;

      if (!eventType || !objectKey) {
        return new Response(
          JSON.stringify({ error: "eventType and objectKey are required" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Only process events for the main bucket under uploads/ prefix
      if (!objectKey.startsWith("uploads/")) {
        return new Response(
          JSON.stringify({ message: "Ignored: not under uploads/ prefix", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Skip system files
      if (objectKey.includes("uploads/system/") || objectKey.includes("branded_")) {
        return new Response(
          JSON.stringify({ message: "Ignored: system or branded file", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const fullUrl = `${publicDomain.replace(/\/$/, "")}/${objectKey}`;
      const parts = objectKey.split("/");
      const userId = parts.length >= 3 ? parts[1] : null;
      const filename = parts.pop() || "Untitled Video";
      const fileExt = filename.split(".").pop()?.toLowerCase() || "";
      const isImage = ["jpg", "jpeg", "png", "webp", "gif"].includes(fileExt);

      // Skip image files (we don't store thumbnails anymore)
      if (isImage) {
        return new Response(
          JSON.stringify({ message: "Ignored: image file", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Validate userId is a proper UUID and exists in profiles
      const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      if (!userId || !uuidRegex.test(userId)) {
        return new Response(
          JSON.stringify({ message: "Ignored: invalid user ID in path", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      // Verify user exists in profiles
      const { data: profile } = await serviceClient
        .from("profiles")
        .select("id")
        .eq("id", userId)
        .maybeSingle();

      if (!profile) {
        return new Response(
          JSON.stringify({ message: "Ignored: user not found in profiles", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (eventType === "object-create" || eventType === "object-update") {
        // Check if this URL already exists in DB
        const { data: existing } = await serviceClient
          .from("videos")
          .select("id")
          .eq("video_url", fullUrl)
          .maybeSingle();

        if (existing) {
          return new Response(
            JSON.stringify({ message: "Already exists in DB", key: objectKey }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        // Insert new video record
        const { error: insertError } = await serviceClient.from("videos").insert({
          user_id: userId,
          video_url: fullUrl,
          caption: filename,
          type: "video",
          created_at: new Date().toISOString(),
        });

        if (insertError) {
          // Ignore duplicate key errors (race condition)
          if (insertError.code === "23505") {
            return new Response(
              JSON.stringify({ message: "Duplicate skipped", key: objectKey }),
              { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
            );
          }
          throw insertError;
        }

        return new Response(
          JSON.stringify({ message: "Video synced", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      if (eventType === "object-delete") {
        // Delete the corresponding DB record
        const { data: record, error: findError } = await serviceClient
          .from("videos")
          .select("id")
          .eq("video_url", fullUrl)
          .maybeSingle();

        if (findError) throw findError;
        if (!record) {
          return new Response(
            JSON.stringify({ message: "Not found in DB, nothing to delete", key: objectKey }),
            { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }

        const { error: deleteError } = await serviceClient
          .from("videos")
          .delete()
          .eq("id", record.id);

        if (deleteError) throw deleteError;

        return new Response(
          JSON.stringify({ message: "Video record deleted", key: objectKey }),
          { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({ error: "Unknown event type", eventType }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "sync-all") {
      // 1. Sync Videos (porn bucket)
      const videoListCommand = new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: "uploads/",
      });
      const { Contents: videoContents } = await s3Client.send(videoListCommand);
      
      let videoSynced = 0;
      if (videoContents && videoContents.length > 0) {
        // Use serviceClient to see ALL existing videos for global deduplication
        const { data: existingVideos } = await serviceClient.from("videos").select("video_url, user_id, caption");
        const existingUrls = new Set((existingVideos ?? []).map((v: any) => v.video_url));
        const existingTitles = new Set((existingVideos ?? []).map((v: any) => `${v.user_id}:${v.caption}`));

        for (const item of videoContents) {
          if (!item.Key) continue;
          const url = `${publicDomain.replace(/\/$/, "")}/${item.Key}`;
          
          // Key format: uploads/{userId}/{filename}
          const parts = item.Key.split("/");
          if (parts.length < 3) continue;
          const userId = parts[1];
          const filename = parts[2] || "Untitled Video";
          const fileExt = filename.split(".").pop()?.toLowerCase() || "";
          const type = ["jpg", "jpeg", "png", "webp"].includes(fileExt) ? "image" : "video";

          // Deduplicate by URL OR UserID+Caption
          if (existingUrls.has(url) || existingTitles.has(`${userId}:${filename}`)) continue;

          const { error } = await serviceClient.from("videos").insert({
            user_id: userId,
            video_url: url,
            caption: filename,
            type: type,
            created_at: item.LastModified?.toISOString() || new Date().toISOString(),
          }, { onConflict: 'video_url', ignoreDuplicates: true });
          if (!error) {
            videoSynced++;
            existingUrls.add(url);
            existingTitles.add(`${userId}:${filename}`);

          }
        }
      }

      // 2. Sync Avatars (avatars bucket)
      const avatarBucket = Deno.env.get("R2_AVATAR_BUCKET_NAME") || "avatars";
      const avatarDomain = Deno.env.get("R2_AVATAR_PUBLIC_DOMAIN") || "https://pub-cc63c55dfcef40758c51cbe77cfd88a1.r2.dev";
      
      const avatarListCommand = new ListObjectsV2Command({
        Bucket: avatarBucket,
        Prefix: "avatars/",
      });
      const { Contents: avatarContents } = await s3Client.send(avatarListCommand);

      let avatarSynced = 0;
      if (avatarContents && avatarContents.length > 0) {
        for (const item of avatarContents) {
          if (!item.Key) continue;
          const url = `${avatarDomain.replace(/\/$/, "")}/${item.Key}`;

          // Key format: avatars/{userId}/{filename}
          const parts = item.Key.split("/");
          if (parts.length < 3) continue;
          const userId = parts[1];

          // Check if profile needs update
          const { data: profile } = await serviceClient.from("profiles").select("avatar_url").eq("id", userId).single();
          if (profile && profile.avatar_url !== url) {
            const { error } = await serviceClient.from("profiles").update({ avatar_url: url }).eq("id", userId);
            if (!error) avatarSynced++;
          }
        }
      }

      return new Response(
        JSON.stringify({ 
          message: "Global sync complete", 
          videoSynced, 
          avatarSynced,
          totalVideos: videoContents?.length || 0,
          totalAvatars: avatarContents?.length || 0
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "list-objects") {
      const command = new ListObjectsV2Command({
        Bucket: targetBucket,
        Prefix: body.prefix || "",
      });
      const { Contents } = await s3Client.send(command);
      return new Response(
        JSON.stringify({ contents: Contents || [] }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "get-latest-attachment") {
      const command = new ListObjectsV2Command({
        Bucket: targetBucket,
        Prefix: body.prefix || "",
      });
      const { Contents } = await s3Client.send(command);
      if (!Contents || Contents.length === 0) {
        return new Response(
          JSON.stringify({ error: "No attachments found" }),
          { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      // Sort by last modified descending
      const latest = Contents.sort((a, b) => (b.LastModified?.getTime() || 0) - (a.LastModified?.getTime() || 0))[0];
      
      const getCommand = new GetObjectCommand({
        Bucket: targetBucket,
        Key: latest.Key,
      });

      // Generate a signed URL for downloading (valid for 1 hour)
      const signedDownloadUrl = await getSignedUrl(s3Client, getCommand, { expiresIn: 3600 });
      
      return new Response(
        JSON.stringify({ url: signedDownloadUrl, key: latest.Key }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (action === "sync-videos") {
      const ownerId = user?.id;
      if (!ownerId) {
        return new Response(
          JSON.stringify({ error: "sync-videos requires a user session" }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }
      const listCommand = new ListObjectsV2Command({
        Bucket: bucketName,
        Prefix: `uploads/${ownerId}/`,
      });

      const { Contents } = await s3Client.send(listCommand);

      if (!Contents || Contents.length === 0) {
        return new Response(
          JSON.stringify({ message: "No videos found", synced: 0, totalInStorage: 0 }),
          {
            status: 200,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }

      const { data: existingVideos, error: existingError } = await supabaseClient
        .from("videos")
        .select("video_url, caption")
        .eq("user_id", user.id);

      if (existingError) {
        throw existingError;
      }

      const existingUrls = new Set((existingVideos ?? []).map((v: { video_url: string }) => v.video_url));
      const existingTitles = new Set((existingVideos ?? []).map((v: { caption: string }) => v.caption));

      const newVideos = Contents.filter((item: any) => {
        if (!item.Key) return false;
        const filename = item.Key.split("/").pop() || "";
        const url = `${publicDomain.replace(/\/$/, "")}/${item.Key}`;
        return !existingUrls.has(url) && !existingTitles.has(filename);
      });

      let syncedCount = 0;

      for (const item of newVideos) {
        if (!item.Key) continue;

        const url = `${publicDomain.replace(/\/$/, "")}/${item.Key}`;
        const filename = item.Key.split("/").pop() || "";
        const fileExt = filename.split(".").pop()?.toLowerCase() || "";
        const type = ["jpg", "jpeg", "png", "webp"].includes(fileExt) ? "image" : "video";

        const { error: insertError } = await supabaseClient
          .from("videos")
          .insert({
            user_id: user.id,
            video_url: url,
            caption: filename || "Untitled Video",
            type: type,
            created_at: item.LastModified?.toISOString() || new Date().toISOString(),
          });

        if (!insertError) {
          syncedCount++;
        }
      }

      return new Response(
        JSON.stringify({
          message: "Sync complete",
          synced: syncedCount,
          totalInStorage: Contents.length,
        }),
        {
          status: 200,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        },
      );
    }

    return new Response(
      JSON.stringify({ error: "Invalid action" }),
      {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";

    return new Response(
      JSON.stringify({ error: message }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      },
    );
  }
});