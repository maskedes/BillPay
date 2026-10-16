// @ts-nocheck
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { S3Client, PutObjectCommand } from "npm:@aws-sdk/client-s3@3.540.0";
import { getSignedUrl } from "npm:@aws-sdk/s3-request-presigner@3.540.0";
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

    const r2Endpoint = Deno.env.get("R2_ENDPOINT");
    const r2AccessKeyId = Deno.env.get("R2_ACCESS_KEY_ID");
    const r2SecretAccessKey = Deno.env.get("R2_SECRET_ACCESS_KEY");
    const r2Bucket = Deno.env.get("R2_BUCKET_NAME") || "lumina-videos";

    if (!supabaseUrl || !anonKey || !r2Endpoint || !r2AccessKeyId || !r2SecretAccessKey) {
      return new Response(JSON.stringify({ error: "Missing required server env vars" }), {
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
      if (!error && data?.user) {
        userId = data.user.id;
      }
    }

    if (!userId && serviceKey) {
      try {
        const body = await req.json();
        if (body?.userId) {
          userId = body.userId;
        }
      } catch {}
    }

    if (!userId) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let body: any = {};
    try {
      body = await req.json();
    } catch {}

    const fileName = (body?.fileName || "upload.mp4").toString().trim();
    const contentType = (body?.contentType || "video/mp4").toString().trim();
    const folder = (body?.folder || "videos").toString().trim();
    const maxSizeMB = Number(body?.maxSizeMB || 500);

    if (!fileName) {
      return new Response(JSON.stringify({ error: "fileName is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
    const objectKey = `${folder}/${userId}/${crypto.randomUUID()}-${safeName}`;

    const r2 = new S3Client({
      region: "auto",
      endpoint: r2Endpoint,
      credentials: {
        accessKeyId: r2AccessKeyId,
        secretAccessKey: r2SecretAccessKey,
      },
    });

    const putCmd = new PutObjectCommand({
      Bucket: r2Bucket,
      Key: objectKey,
      ContentType: contentType,
    });

    const expiresIn = 3600;
    const uploadUrl = await getSignedUrl(r2, putCmd, { expiresIn });

    return new Response(
      JSON.stringify({
        uploadUrl,
        objectKey,
        bucket: r2Bucket,
        expiresIn,
        maxSizeMB,
        contentType,
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      }
    );
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error?.message || "Internal error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
