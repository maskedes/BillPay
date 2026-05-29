// Combined reprocess endpoint: enqueue, worker, monitor, trigger
// Use ?action=enqueue|worker|monitor|trigger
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
// Action: enqueue — Queue a single video for processing
// ────────────────────────────────────────────
async function handleEnqueue(req, res) {
  const { sourceUrl, originalR2Url, attachEndVideo = true, replaceOriginal = true } = req.body || {};
  if (!sourceUrl) return res.status(400).json({ error: 'sourceUrl required' });

  const payload = {
    source_url: sourceUrl,
    original_r2_url: originalR2Url || sourceUrl,
    attach_end_video: attachEndVideo,
    replace_original: replaceOriginal,
    status: 'pending',
    retry_count: 0,
    max_retries: 3,
    created_at: new Date().toISOString()
  };

  const insertRes = await axios.post(`${SUPABASE_URL}/rest/v1/reprocess_jobs`, payload, {
    headers: supabaseHeaders(),
    timeout: AXIOS_TIMEOUT
  });

  const job = insertRes.data?.[0];
  return res.status(200).json({
    success: true,
    jobId: job?.id,
    status: 'enqueued',
    message: 'Video queued for processing',
    job
  });
}

// ────────────────────────────────────────────
// Action: worker — Process pending jobs from the queue
// ────────────────────────────────────────────
async function handleWorker(req, res) {
  const {
    batchSize = 5,
    concurrency = 2,
    workerName = `worker-${Date.now()}`
  } = req.body || {};

  const baseUrl = process.env.SELF_BASE_URL || `https://${req.headers.host}`;

  // Fetch pending jobs
  const jobsRes = await axios.get(
    `${SUPABASE_URL}/rest/v1/reprocess_jobs?` +
    `status=eq.pending&` +
    `order=created_at.asc&` +
    `limit=${batchSize}`,
    {
      headers: supabaseHeaders(),
      timeout: AXIOS_TIMEOUT
    }
  );

  const jobs = jobsRes.data || [];
  console.log(`[${workerName}] Found ${jobs.length} pending jobs`);

  if (jobs.length === 0) {
    return res.status(200).json({
      success: true,
      message: 'No pending jobs',
      processed: 0,
      results: []
    });
  }

  const queue = [...jobs];
  const workers = new Array(concurrency).fill(null).map(async (_, workerIndex) => {
    const workerResults = [];
    while (queue.length > 0) {
      const job = queue.shift();
      const jobId = job.id;

      try {
        console.log(`[${workerName}:worker-${workerIndex}] Processing job ${jobId.substring(0, 8)}...`);

        // Mark as processing
        await axios.patch(
          `${SUPABASE_URL}/rest/v1/reprocess_jobs?id=eq.${jobId}`,
          {
            status: 'processing',
            started_at: new Date().toISOString(),
            processed_by: workerName
          },
          {
            headers: supabaseHeaders(),
            timeout: AXIOS_TIMEOUT
          }
        );

        // Process via video/process endpoint (pass as POST body)
        const procRes = await axios.post(`${baseUrl}/api/video/process`, {
          sourceUrl: job.source_url,
          originalR2Url: job.original_r2_url,
          attachEndVideo: job.attach_end_video,
          replaceOriginal: job.replace_original
        }, {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`
          },
          timeout: 600000
        });

        const mergedUrl = procRes.data?.publicUrl;
        const videoId = procRes.data?.videoId;

        // Mark as completed
        await axios.patch(
          `${SUPABASE_URL}/rest/v1/reprocess_jobs?id=eq.${jobId}`,
          {
            status: 'completed',
            merged_url: mergedUrl,
            video_id: videoId,
            completed_at: new Date().toISOString(),
            error_message: null
          },
          {
            headers: supabaseHeaders(),
            timeout: AXIOS_TIMEOUT
          }
        );

        workerResults.push({ jobId, status: 'completed', videoId, mergedUrl });
        console.log(`[${workerName}:worker-${workerIndex}] Job ${jobId.substring(0, 8)} completed`);

      } catch (jobErr) {
        console.error(`[${workerName}:worker-${workerIndex}] Job ${jobId.substring(0, 8)} failed:`, jobErr.message);

        const updatedRetryCount = (job.retry_count || 0) + 1;
        const newStatus = updatedRetryCount >= (job.max_retries || 3) ? 'dead_letter' : 'pending';
        const errorMsg = jobErr.response?.data?.error || jobErr.message;

        try {
          await axios.patch(
            `${SUPABASE_URL}/rest/v1/reprocess_jobs?id=eq.${jobId}`,
            {
              status: newStatus,
              retry_count: updatedRetryCount,
              error_message: errorMsg,
              completed_at: newStatus === 'dead_letter' ? new Date().toISOString() : null
            },
            {
              headers: supabaseHeaders(),
              timeout: AXIOS_TIMEOUT
            }
          );
        } catch (updateErr) {
          console.error(`[${workerName}] Failed to update job status:`, updateErr.message);
        }

        workerResults.push({ jobId, status: newStatus, error: errorMsg, retryCount: updatedRetryCount });
      }
    }
    return workerResults;
  });

  const allResults = (await Promise.all(workers)).flat();

  return res.status(200).json({
    success: true,
    workerName,
    concurrency,
    processed: allResults.length,
    results: allResults
  });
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
// Action: trigger — Discover unprocessed R2 uploads
// ────────────────────────────────────────────
async function handleTrigger(req, res) {
  const { batchSize = 5, offset = 0, mode = 'enqueue', concurrency = 2 } = req.body || {};
  const baseUrl = process.env.SELF_BASE_URL || `https://${req.headers.host}`;

  console.log(`[reprocess:trigger] Mode: ${mode}, Batch: ${batchSize}, Offset: ${offset}, Concurrency: ${concurrency}`);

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
    if (!VIDEO_EXTS.has(ext)) return false;
    return true;
  });

  console.log(`[reprocess:trigger] Found ${candidates.length} video candidates`);
  const slice = candidates.slice(offset, offset + batchSize);

  if (mode === 'enqueue') {
    const results = [];
    for (const item of slice) {
      const sourceUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${item.Key}`;
      try {
        const enqueueRes = await axios.post(`${baseUrl}/api/reprocess`, {
          action: 'enqueue',
          sourceUrl,
          originalR2Url: sourceUrl,
          attachEndVideo: true,
          replaceOriginal: true
        }, {
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
          timeout: AXIOS_TIMEOUT
        });
        results.push({ key: item.Key, jobId: enqueueRes.data?.jobId, status: 'enqueued' });
      } catch (err) {
        results.push({ key: item.Key, error: err.response?.data || err.message });
      }
    }
    return res.status(200).json({
      mode: 'enqueue',
      enqueued: results.filter(r => r.jobId).length,
      failed: results.filter(r => r.error).length,
      results
    });
  }

  if (mode === 'worker') {
    const workerRes = await axios.post(`${baseUrl}/api/reprocess`, {
      action: 'worker',
      batchSize,
      concurrency,
      workerName: `trigger-worker-${Date.now()}`
    }, {
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
      timeout: 600000
    });
    return res.status(200).json({ mode: 'worker', ...workerRes.data });
  }

  // inline mode (legacy)
  const queue = slice.slice();
  const workers = new Array(concurrency).fill(null).map(async () => {
    const workerResults = [];
    while (queue.length > 0) {
      const item = queue.shift();
      const sourceUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${item.Key}`;
      try {
        const procRes = await axios.post(`${baseUrl}/api/video/process`, {
          sourceUrl,
          originalR2Url: sourceUrl,
          attachEndVideo: true,
          replaceOriginal: true
        }, {
          headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` },
          timeout: 120000
        });
        workerResults.push({ key: item.Key, status: 'processed', result: procRes.data });
      } catch (err) {
        workerResults.push({ key: item.Key, error: err.response?.data || err.message });
      }
    }
    return workerResults;
  });

  const flat = (await Promise.all(workers)).flat();
  return res.status(200).json({
    mode: 'inline',
    processed: flat.filter(r => !r.error).length,
    failed: flat.filter(r => r.error).length,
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
      case 'enqueue':
        return await handleEnqueue(req, res);
      case 'worker':
        return await handleWorker(req, res);
      case 'monitor':
        return await handleMonitor(req, res);
      case 'trigger':
        return await handleTrigger(req, res);
      default:
        // Default to monitor view (GET without action)
        if (req.method === 'GET') return await handleMonitor(req, res);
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
