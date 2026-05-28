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

  try {
    const { jobId, status, limit = 50 } = req.query;

    let query = `${SUPABASE_URL}/rest/v1/reprocess_jobs?`;

    if (jobId) {
      query += `id=eq.${jobId}`;
    } else if (status) {
      query += `status=eq.${status}&order=created_at.desc&limit=${limit}`;
    } else {
      // Return summary stats
      query = null;
    }

    if (query) {
      const jobsRes = await axios.get(query, {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        timeout: AXIOS_TIMEOUT
      });

      return res.status(200).json({
        success: true,
        jobs: jobsRes.data || [],
        count: jobsRes.data?.length || 0
      });
    }

    // Get summary stats
    const [pendingRes, processingRes, completedRes, failedRes, deadLetterRes] = await Promise.all([
      axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.pending&select=id`, {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        timeout: AXIOS_TIMEOUT
      }),
      axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.processing&select=id`, {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        timeout: AXIOS_TIMEOUT
      }),
      axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.completed&select=id`, {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        timeout: AXIOS_TIMEOUT
      }),
      axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.failed&select=id`, {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        timeout: AXIOS_TIMEOUT
      }),
      axios.get(`${SUPABASE_URL}/rest/v1/reprocess_jobs?status=eq.dead_letter&select=id`, {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
        timeout: AXIOS_TIMEOUT
      })
    ]);

    const stats = {
      pending: pendingRes.data?.length || 0,
      processing: processingRes.data?.length || 0,
      completed: completedRes.data?.length || 0,
      failed: failedRes.data?.length || 0,
      dead_letter: deadLetterRes.data?.length || 0,
      total: (pendingRes.data?.length || 0) + (processingRes.data?.length || 0) + 
             (completedRes.data?.length || 0) + (failedRes.data?.length || 0) + 
             (deadLetterRes.data?.length || 0)
    };

    return res.status(200).json({
      success: true,
      stats,
      timestamp: new Date().toISOString()
    });

  } catch (err) {
    console.error('Monitor query failed:', err.response?.data || err.message || err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Monitor failed',
      details: err.response?.data
    });
  }
};
