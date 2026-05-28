const axios = require('axios');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const R2_PUBLIC_DOMAIN = process.env.R2_PUBLIC_DOMAIN || process.env.R2_ATTACHMENT_PUBLIC_DOMAIN || '';
const AXIOS_TIMEOUT = parseInt(process.env.VIDEO_PROCESS_AXIOS_TIMEOUT_MS || '30000', 10);
const VIDEO_EXTS = new Set(['mp4','webm','mkv','mov','avi','ts','m2ts']);

module.exports = async (req, res) => {
  // simple auth: require service role key in Authorization header
  const auth = req.headers.authorization || '';
  if (!auth || !auth.includes(SUPABASE_SERVICE_KEY)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  try {
    // options: { batchSize, offset, mode: 'inline'|'enqueue'|'worker', concurrency }
    const { batchSize = 5, offset = 0, mode = 'enqueue', concurrency = 2 } = req.body || {};

    console.log(`[reprocess_trigger] Mode: ${mode}, Batch: ${batchSize}, Offset: ${offset}, Concurrency: ${concurrency}`);

    // 1. List uploads in R2
    const listRes = await axios.post(`${SUPABASE_URL}/functions/v1/r2-manager`, {
      action: 'list-objects',
      prefix: 'uploads/'
    }, {
      headers: { 
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 
        'apikey': SUPABASE_ANON_KEY, 
        'Content-Type': 'application/json' 
      },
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

    console.log(`[reprocess_trigger] Found ${candidates.length} video candidates`);

    const slice = candidates.slice(offset, offset + batchSize);
    const baseUrl = process.env.SELF_BASE_URL || `https://${req.headers.host}`;

    if (mode === 'enqueue') {
      // Queue jobs for later processing via worker
      const results = [];
      for (const item of slice) {
        const sourceUrl = `${R2_PUBLIC_DOMAIN.replace(/\/$/, '')}/${item.Key}`;
        try {
          const enqueueRes = await axios.post(`${baseUrl}/api/reprocess_enqueue`, {
            sourceUrl,
            originalR2Url: sourceUrl,
            attachEndVideo: true,
            replaceOriginal: true
          }, {
            headers: { 
              'Content-Type': 'application/json', 
              'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` 
            },
            timeout: AXIOS_TIMEOUT
          });
          results.push({ 
            key: item.Key, 
            jobId: enqueueRes.data?.jobId,
            status: 'enqueued' 
          });
        } catch (err) {
          results.push({ 
            key: item.Key, 
            error: err.response?.data || err.message 
          });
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
      // Delegate to the worker processor
      const workerRes = await axios.post(`${baseUrl}/api/reprocess_worker`, {
        batchSize,
        concurrency,
        workerName: `trigger-worker-${Date.now()}`
      }, {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`
        },
        timeout: 600000 // 10 minutes for worker
      });

      return res.status(200).json({
        mode: 'worker',
        ...workerRes.data
      });
    }

    // inline mode: limited concurrency (legacy)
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
            headers: { 
              'Content-Type': 'application/json', 
              'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}` 
            },
            timeout: 120000
          });
          workerResults.push({ 
            key: item.Key, 
            status: 'processed',
            result: procRes.data 
          });
        } catch (err) {
          workerResults.push({ 
            key: item.Key, 
            error: err.response?.data || err.message 
          });
        }
      }
      return workerResults;
    });

    const all = await Promise.all(workers);
    const flat = all.flat();
    
    return res.status(200).json({ 
      mode: 'inline', 
      processed: flat.filter(r => !r.error).length, 
      failed: flat.filter(r => r.error).length,
      results: flat 
    });
    
  } catch (err) {
    console.error('reprocess trigger failed', err.response?.data || err.message || err);
    return res.status(500).json({ 
      error: err.message || 'Failed',
      details: err.response?.data
    });
  }
};
