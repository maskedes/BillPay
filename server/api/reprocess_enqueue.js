const axios = require('axios');

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;
const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const AXIOS_TIMEOUT = parseInt(process.env.VIDEO_PROCESS_AXIOS_TIMEOUT_MS || '30000', 10);

module.exports = async (req, res) => {
  const auth = req.headers.authorization || '';
  if (!auth || !auth.includes(SUPABASE_SERVICE_KEY)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { sourceUrl, originalR2Url, attachEndVideo = true, replaceOriginal = true } = req.body || {};
  if (!sourceUrl) return res.status(400).json({ error: 'sourceUrl required' });

  try {
    // Insert a job row into `reprocess_jobs` table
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
      headers: { 
        'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`, 
        'apikey': SUPABASE_ANON_KEY, 
        'Content-Type': 'application/json', 
        'Prefer': 'return=representation' 
      },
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
  } catch (err) {
    console.error('enqueue failed', err.response?.data || err.message || err);
    return res.status(500).json({ 
      error: err.message || 'enqueue failed',
      details: err.response?.data
    });
  }
};
