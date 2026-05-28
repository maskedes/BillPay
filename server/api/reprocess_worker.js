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
    const { 
      batchSize = 5, 
      concurrency = 2, 
      workerName = `worker-${Date.now()}` 
    } = req.body || {};

    const baseUrl = process.env.SELF_BASE_URL || `https://${req.headers.host}`;

    // 1. Fetch pending jobs from the queue (ordered by created_at)
    const jobsRes = await axios.get(
      `${SUPABASE_URL}/rest/v1/reprocess_jobs?` +
      `status=eq.pending&` +
      `order=created_at.asc&` +
      `limit=${batchSize}`,
      {
        headers: {
          'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
          'apikey': SUPABASE_ANON_KEY,
          'Content-Type': 'application/json'
        },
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

    // 2. Process jobs with controlled concurrency
    const queue = [...jobs];
    const results = [];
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
              headers: {
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/json'
              },
              timeout: AXIOS_TIMEOUT
            }
          );

          // 3. Call the video/process endpoint with the job data
          const procRes = await axios.post(`${baseUrl}/api/video/process`, 
            new (require('form-data'))(),
            {
              params: {
                sourceUrl: job.source_url,
                originalR2Url: job.original_r2_url,
                attachEndVideo: job.attach_end_video,
                replaceOriginal: job.replace_original
              },
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`
              },
              timeout: 600000 // 10 minutes for video processing
            }
          );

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
              headers: {
                'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                'apikey': SUPABASE_ANON_KEY,
                'Content-Type': 'application/json'
              },
              timeout: AXIOS_TIMEOUT
            }
          );

          workerResults.push({
            jobId,
            status: 'completed',
            videoId,
            mergedUrl
          });
          
          console.log(`[${workerName}:worker-${workerIndex}] Job ${jobId.substring(0, 8)}... completed`);

        } catch (jobErr) {
          console.error(`[${workerName}:worker-${workerIndex}] Job ${jobId.substring(0, 8)}... failed:`, jobErr.message);
          
          // Increment retry count
          const updatedRetryCount = job.retry_count + 1;
          const newStatus = updatedRetryCount >= job.max_retries ? 'dead_letter' : 'pending';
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
                headers: {
                  'Authorization': `Bearer ${SUPABASE_SERVICE_KEY}`,
                  'apikey': SUPABASE_ANON_KEY,
                  'Content-Type': 'application/json'
                },
                timeout: AXIOS_TIMEOUT
              }
            );
          } catch (updateErr) {
            console.error(`[${workerName}:worker-${workerIndex}] Failed to update job status:`, updateErr.message);
          }

          workerResults.push({
            jobId,
            status: newStatus,
            error: errorMsg,
            retryCount: updatedRetryCount
          });
        }
      }
      return workerResults;
    });

    const allResults = await Promise.all(workers);
    const flatResults = allResults.flat();

    return res.status(200).json({
      success: true,
      workerName,
      concurrency,
      processed: flatResults.length,
      results: flatResults
    });

  } catch (err) {
    console.error('Worker process failed:', err.response?.data || err.message || err);
    return res.status(500).json({
      success: false,
      error: err.message || 'Worker failed',
      details: err.response?.data
    });
  }
};
