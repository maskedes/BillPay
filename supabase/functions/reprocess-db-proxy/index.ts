// Supabase Edge Function: reprocess-db-proxy
// Acts as a database proxy for the reprocess_jobs table
// Uses the internal service_role key (injected by Supabase) to bypass RLS
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL") || "https://qpcajgjkqdgwonazgcpu.supabase.co";
const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || "";
// Internal shared secret for authenticating requests from our Vercel server
const INTERNAL_SECRET = Deno.env.get("REPROCESS_INTERNAL_SECRET") || "billpay-reprocess-internal-2026";

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

serve(async (req) => {
  // CORS
  if (req.method === "OPTIONS") {
    return new Response(null, {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization",
      },
    });
  }

  // Auth check
  const authHeader = req.headers.get("Authorization") || "";
  const apiKey = req.headers.get("apikey") || "";
  if (!authHeader.includes(INTERNAL_SECRET) && apiKey !== INTERNAL_SECRET) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }

  try {
    const body = await req.json();
    const { action, data, filters } = body;

    switch (action) {
      case "insert": {
        const { data: result, error } = await supabase
          .from("reprocess_jobs")
          .insert(data)
          .select();
        if (error) throw error;
        return new Response(JSON.stringify({ success: true, data: result }), {
          headers: { "Content-Type": "application/json" },
        });
      }

      case "select": {
        let query = supabase.from("reprocess_jobs").select(data?.select || "*");
        if (filters?.status) query = query.eq("status", filters.status);
        if (filters?.limit) query = query.limit(filters.limit);
        if (filters?.order) query = query.order(filters.order, { ascending: filters.ascending ?? false });
        const { data: result, error } = await query;
        if (error) throw error;
        return new Response(JSON.stringify({ success: true, data: result }), {
          headers: { "Content-Type": "application/json" },
        });
      }

      case "update": {
        let query = supabase.from("reprocess_jobs").update(data);
        if (filters?.id) query = query.eq("id", filters.id);
        if (filters?.status) query = query.eq("status", filters.status);
        const { data: result, error } = await query.select();
        if (error) throw error;
        return new Response(JSON.stringify({ success: true, data: result }), {
          headers: { "Content-Type": "application/json" },
        });
      }

      case "count": {
        let query = supabase.from("reprocess_jobs").select("*", { count: "exact", head: true });
        if (filters?.status) query = query.eq("status", filters.status);
        const { count, error } = await query;
        if (error) throw error;
        return new Response(JSON.stringify({ success: true, count }), {
          headers: { "Content-Type": "application/json" },
        });
      }

      default:
        return new Response(JSON.stringify({ error: `Unknown action: ${action}` }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
    }
  } catch (err) {
    return new Response(JSON.stringify({ success: false, error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});
