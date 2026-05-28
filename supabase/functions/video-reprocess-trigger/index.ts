import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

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

  if (req.method !== "POST") {
    return new Response(
      JSON.stringify({ error: "Method not allowed" }),
      { status: 405, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const serverBaseUrl = Deno.env.get("SERVER_BASE_URL") || "https://billpay.vercel.app";

    if (!supabaseUrl || !supabaseServiceKey) {
      throw new Error("Missing Supabase environment variables");
    }

    const authHeader = req.headers.get("Authorization");
    const isAuthorized = authHeader?.includes(supabaseServiceKey) || 
                         req.headers.get("x-internal-secret") === Deno.env.get("X_INTERNAL_SECRET");

    if (!isAuthorized) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { batchSize = 5, concurrency = 2 } = await req.json().catch(() => ({}));

    console.log(`Processing reprocess jobs: batchSize=${batchSize}, concurrency=${concurrency}`);

    // Trigger the worker endpoint on the server
    const triggerRes = await fetch(`${serverBaseUrl}/api/reprocess?action=worker`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${supabaseServiceKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        batchSize,
        concurrency,
        workerName: `auto-trigger-${Date.now()}`
      })
    });

    const triggerData = await triggerRes.json();

    if (!triggerRes.ok) {
      throw new Error(`Worker returned ${triggerRes.status}: ${JSON.stringify(triggerData)}`);
    }

    return new Response(
      JSON.stringify({
        success: true,
        message: "Video processing triggered",
        workerResponse: triggerData
      }),
      {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );

  } catch (err) {
    console.error("Error:", err.message);
    return new Response(
      JSON.stringify({
        error: err.message || "Internal server error",
        success: false
      }),
      {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      }
    );
  }
});
