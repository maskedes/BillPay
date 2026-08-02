// Combined reprocess endpoint: trigger, monitor
// Use ?action=monitor|trigger
process.noDeprecation = true; // Suppress url.parse deprecation warning from deps
const axios = require('axios');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
const R2_PUBLIC_DOMAIN = process.env.R2_PUBLIC_DOMAIN || process.env.R2_ATTACHMENT_PUBLIC_DOMAIN || '';
const AXIOS_TIMEOUT = parseInt(process.env.VIDEO_PROCESS_AXIOS_TIMEOUT_MS || '30000', 10);
const VIDEO_EXTS = new Set(['mp4','webm','mkv','mov','avi','ts','m2ts']);

function auth(req, res) {
  const auth = req.headers.authorization || '';
  if (!auth || !auth.includes(SUPABASE_SERVICE_KEY)) {
    res.status(401).json({ error: 'Unauthorized' });
    return false;
  }
  return true;
}

// Headers for Supabase REST API calls (uses secret key as apikey)
function supabaseHeaders() {
  return {
    'apikey': SUPABASE_SERVICE_KEY,
    'Content-Type': 'application/json'
  };
}

// ────────────────────────────────────────────
// Helper: Check if a video URL already exists in the videos table
// ────────────────────────────────────────────
async function isVideoAlreadyProcessed(r2PublicUrl) {
  try {
    const res = await axios.get(
      `${SUPABASE_URL}/rest/v1/videos?select=id&video_url=eq.${encodeURIComponent(r2PublicUrl)}&limit=1`,
      { headers: supabaseHeaders(), timeout: AXIOS_TIMEOUT }
    );
    return (res.data || []).length > 0;
  } catch {
    return false;
  }
}

// ────────────────────────────────────────────
// Action: monitor — Check job status
// ────────────────────────────────────────────
async function handleMonitor(req, res) {
  const { jobId, status, limit = 50 } = req.query;

  if (jobId || status) {
    let query = `${SUPABASE_URL}/rest/v1/reprocess_jobs?`;
    if (jobId) {
      query += `id=eq.${jobId}`;
    } else if (status) {
      query += `status=eq.${status}&order=created_at.desc&limit=${limit}`;
    }

    const jobsRes = await axios.get(query, {
      headers: supabaseHeaders(),
      timeout: AXIOS_TIMEOUT
    });

    return res.status(200).json({
      success: true,
      jobs: jobsRes.data || [],
      count: jobsRes.data?.length || 0
    });
  }

  // Summary stats
  const [pendingRes, processingRes, completedRes, failedRes, deadLetterRes] = await Promise.all([
    axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.pending&select=id`, {
      headers: supabaseHeaders(), timeout: AXIOS_TIMEOUT
    }),
    axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.processing&select=id`, {
      headers: supabaseHeaders(), timeout: AXIOS_TIMEOUT
    }),
    axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.completed&select=id`, {
      headers: supabaseHeaders(), timeout: AXIOS_TIMEOUT
    }),
    axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.failed&select=id`, {
      headers: supabaseHeaders(), timeout: AXIOS_TIMEOUT
    }),
    axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.dead_letter&select=id`, {
      headers: supabaseHeaders(), timeout: AXIOS_TIMEOUT
    })
  ]);

  const stats = {
    pending: pendingRes.data?.length || 0,
    processing: processingRes.data?.length || 0,
    completed: completedRes.data?.length || 0,
    failed: failedRes.data?.length || 0,
    dead_letter: deadLetterRes.data?.length || 0,
    total: [pendingRes, processingRes, completedRes, failedRes, deadLetterRes].reduce((s, r) => s + (r.data?.length || 0), 0)
  };

  return res.status(200).json({ success: true, stats, timestamp: new Date().toISOString() });
}

// ────────────────────────────────────────────
// Action: trigger — Scan R2 for unprocessed videos and process them
// ────────────────────────────────────────────
async function handleTrigger(req, res) {
  const { batchSize = 5, offset = 0, concurrency = 2, attachEndVideo = true, replaceOriginal = true } = req.body || {};
  const baseUrl = process.env.SELF_BASE_URL || `https://${req.headers.host}`;

  console.log(`[reprocess:trigger] Batch: ${batchSize}, Offset: ${offset}, Concurrency: ${concurrency}`);

  // List uploads in R2
  const listRes = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
    action: 'list-objects',
    prefix: 'uploads/'
  }, {
    headers: { 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 'apikey': SUPABASE_ANON_KEY, 'Content-Type': 'application/json' },
    timeout: AXIOS_TIMEOUT
  });

  const items = listRes.data.contents || [];
  const candidates = items.filter(i => {
    if (!i.Key) return false;
    if (i.Key.includes('lumina_merged')) return false;
    const ext = (i.Key.split('.').pop() || '').toLowerCase();
    return VIDEO_EXTS.has(ext);
  });

  console.log(`[reprocess:trigger] Found ${candidates.length} video candidates`);
  const slice = candidates.slice(offset, offset + batchSize);

  if (slice.length === 0) {
    return res.status(200).json({
      mode: 'inline',
      processed: 0,
      skipped: 0,
      failed: 0,
      total_candidates: candidates.length,
      message: 'No videos to process in this batch',
      results: []
    });
  }

  // Process each video inline — directly calls video/process
  const queue = slice.slice();
  const workers = new Array(Math.min(concurrency, slice.length)).fill(null).map(async () => {
    const workerResults = [];
    while (queue.length > 0) {
      const item = queue.shift();
      const sourceUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${item.Key}`;

      try {
        // Skip if already in videos table
        const alreadyProcessed = await isVideoAlreadyProcessed(sourceUrl);
        if (alreadyProcessed) {
          workerResults.push({ key: item.Key, status: 'skipped', reason: 'Already processed' });
          continue;
        }

        const procRes = await axios.post(`${baseUrl}/api/video/process`, {
          sourceUrl,
          originalR2Url: sourceUrl,
          attachEndVideo,
          replaceOriginal
        }, {
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
          timeout: 300000 // 5 min per video
        });
        workerResults.push({ key: item.Key, status: 'processed', result: procRes.data });
      } catch (err) {
        workerResults.push({ key: item.Key, error: err.response?.data || err.message });
      }
    }
    return workerResults;
  });

  const flat = (await Promise.all(workers)).flat();
  const processed = flat.filter(r => r.status === 'processed').length;
  const skipped = flat.filter(r => r.status === 'skipped').length;
  const failed = flat.filter(r => r.error).length;

  return res.status(200).json({
    mode: 'inline',
    batch_size: batchSize,
    offset,
    total_candidates: candidates.length,
    processed,
    skipped,
    failed,
    results: flat
  });
}

// ────────────────────────────────────────────
// Main router
// ────────────────────────────────────────────
module.exports = async (req, res) => {
  const { action } = req.query;

  // CORS
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();

  if (!auth(req, res)) return;

  try {
    switch (action) {
      case 'trigger':
        return await handleTrigger(req, res);
      case 'monitor':
        return await handleMonitor(req, res);
      default:
        // Default to monitor view (GET without action)
        if (req.method === 'GET') return await handleMonitor(req, res);
        return res.status(400).json({ error: 'Unknown action. Use ?action=monitor or ?action=trigger' });
        return res.status(400).json({
          error: 'Invalid action',
          validActions: ['enqueue', 'worker', 'monitor', 'trigger']
        });
    }
  } catch (err) {
    console.error(`[reprocess:${action}] Error:`, err.response?.data || err.message || err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Internal error',
      details: err.response?.data
    });
  }
};
