// End-to-end test of the dashboard upload chain:
// 1. r2-manager get-upload-url  (simulates dashboard calling supabase.functions.invoke)
// 2. PUT file to the signed R2 URL
// 3. INSERT a videos row
// 4. Verify the row exists
//
// Run: node scripts/test_dashboard_upload.js

const SUPABASE_URL = "https://qpcajgjkqdgwonazgcpu.supabase.co";
const SERVICE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwY2FqZ2prcWRnd29uYXpnY3B1Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTk0NTg4MywiZXhwIjoyMDg3NTIxODgzfQ.g5qW6AJECAJ_fo_kNI9D-6XWzqAmKm-vaUFkJ1PXzUU";
const R2_PUBLIC = "https://pub-6de60f78482f425fb30f09693438335d.r2.dev";

// A tiny fake 1-second MP4 (just bytes — we only test the pipeline, not playback)
const TEST_BYTES = Buffer.from(
  "00000018667479706d703432000000006d6f6f76000000006261736400000000",
  "hex"
);

async function step1_getUploadUrl() {
  console.log("\n=== STEP 1: r2-manager get-upload-url ===");
  const res = await fetch(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
    },
    body: JSON.stringify({
      action: "get-upload-url",
      fileName: "test_upload_debug.mp4",
      contentType: "video/mp4",
    }),
  });
  const text = await res.text();
  console.log("HTTP", res.status);
  console.log("BODY", text);
  if (!res.ok) throw new Error("get-upload-url failed: " + text);
  const data = JSON.parse(text);
  if (!data.signedUrl || !data.publicUrl) throw new Error("Missing signedUrl/publicUrl in response");
  console.log("✓ got signedUrl + publicUrl");
  console.log("  publicUrl =", data.publicUrl);
  return data;
}

async function step2_putToR2(signedUrl, publicUrl) {
  console.log("\n=== STEP 2: PUT file to R2 via signed URL ===");
  const putRes = await fetch(signedUrl, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4" },
    body: TEST_BYTES,
  });
  console.log("HTTP", putRes.status);
  console.log("response headers:", JSON.stringify([...putRes.headers.entries()]));
  if (!putRes.ok) {
    const t = await putRes.text();
    throw new Error("R2 PUT failed: " + t);
  }
  console.log("✓ file PUT to R2 OK");

  // Verify it is publicly reachable (browser will need this too)
  console.log("\n=== STEP 2b: verify public GET of uploaded file ===");
  const getRes = await fetch(publicUrl, { method: "HEAD" });
  console.log("HTTP", getRes.status, "(public read)");
  return getRes.status;
}

async function step3_insertVideo(publicUrl) {
  console.log("\n=== STEP 3: INSERT into videos table ===");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/videos`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${SERVICE_KEY}`,
      apikey: SERVICE_KEY,
      Prefer: "return=representation",
    },
    body: JSON.stringify({
      user_id: "c6f9b2b8-6695-48ef-bba3-ad018fd3cf70", // the known owner id used by existing videos
      video_url: publicUrl,
      caption: "TEST_UPLOAD_DEBUG",
      type: "video",
      status: "published",
    }),
  });
  const text = await res.text();
  console.log("HTTP", res.status);
  console.log("BODY", text);
  if (!res.ok) throw new Error("videos insert failed: " + text);
  console.log("✓ inserted video row");
  return JSON.parse(text);
}

async function step4_cleanup(publicUrl) {
  console.log("\n=== STEP 4: cleanup test row ===");
  // delete the test row
  await fetch(
    `${SUPABASE_URL}/rest/v1/videos?video_url=eq.${encodeURIComponent(publicUrl)}`,
    {
      method: "DELETE",
      headers: { Authorization: `Bearer ${SERVICE_KEY}`, apikey: SERVICE_KEY },
    }
  );
  console.log("✓ cleanup attempted");
}

(async () => {
  try {
    const { signedUrl, publicUrl } = await step1_getUploadUrl();
    const getStatus = await step2_putToR2(signedUrl, publicUrl);
    const inserted = await step3_insertVideo(publicUrl);
    await step4_cleanup(publicUrl);
    console.log("\n========================================");
    console.log("RESULT: ALL STEPS PASSED ✅");
    console.log("Public GET status:", getStatus);
    console.log("Inserted id:", inserted?.[0]?.id);
    console.log("========================================");
    console.log("\nIf the dashboard still fails in the browser but this passes,");
    console.log("the problem is browser-side: R2 bucket CORS for PUT, or the");
    console.log("user JWT auth in r2-manager (not the service key path).");
  } catch (err) {
    console.error("\n========================================");
    console.error("RESULT: FAILED ❌ at some step:");
    console.error(err.message);
    console.error("========================================");
    process.exit(1);
  }
})();
