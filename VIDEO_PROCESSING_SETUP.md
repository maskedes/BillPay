# Video Processing System Setup Guide

## Overview

Your video processing system now has:
- ✅ Persistent job queue with retry logic
- ✅ Concurrent worker processing
- ✅ Automatic fallback for missing branding videos  
- ✅ Error tracking and dead-letter queue
- ✅ Job status monitoring
- ✅ Auto-triggering via scheduled functions

---

## 1. Database Setup

The migration `20260328100000_add_reprocess_jobs_table.sql` creates:
- `reprocess_jobs` table with status tracking
- Automatic `updated_at` timestamp handling
- Indexes for fast queries
- RLS policies

**To apply the migration:**
```bash
npx supabase migration up
```

---

## 2. Environment Variables

Add these to your `.env.local` and Vercel environment:

```env
# Existing (make sure these are set)
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your_service_key
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
R2_PUBLIC_DOMAIN=https://your-domain.r2.dev

# New (for worker scheduling)
SERVER_BASE_URL=https://billpay.vercel.app
X_INTERNAL_SECRET=your_internal_secret_key
VIDEO_PROCESS_AXIOS_TIMEOUT_MS=30000
```

---

## 3. API Endpoints

### 3.1 Queue Job for Processing
```bash
curl -X POST https://billpay.vercel.app/api/reprocess_enqueue \
  -H "Authorization: Bearer YOUR_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "sourceUrl": "https://r2.dev/uploads/user/video.mp4",
    "attachEndVideo": true,
    "replaceOriginal": true
  }'
```

Response:
```json
{
  "success": true,
  "jobId": "550e8400-e29b-41d4-a716-446655440000",
  "status": "enqueued",
  "message": "Video queued for processing"
}
```

---

### 3.2 Process Queued Jobs (Worker)
```bash
curl -X POST https://billpay.vercel.app/api/reprocess_worker \
  -H "Authorization: Bearer YOUR_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "batchSize": 5,
    "concurrency": 2
  }'
```

Response:
```json
{
  "success": true,
  "workerName": "worker-1234567890",
  "concurrency": 2,
  "processed": 5,
  "results": [
    {
      "jobId": "550e8400-e29b-41d4-a716-446655440000",
      "status": "completed",
      "videoId": "user-video-uuid",
      "mergedUrl": "https://r2.dev/uploads/merged_video.mp4"
    }
  ]
}
```

---

### 3.3 Monitor Job Status
```bash
# Get summary stats
curl -X GET https://billpay.vercel.app/api/reprocess_monitor \
  -H "Authorization: Bearer YOUR_SERVICE_KEY"

# Get pending jobs
curl -X GET "https://billpay.vercel.app/api/reprocess_monitor?status=pending&limit=20" \
  -H "Authorization: Bearer YOUR_SERVICE_KEY"

# Get specific job
curl -X GET "https://billpay.vercel.app/api/reprocess_monitor?jobId=550e8400-e29b-41d4-a716-446655440000" \
  -H "Authorization: Bearer YOUR_SERVICE_KEY"
```

Response:
```json
{
  "success": true,
  "stats": {
    "pending": 10,
    "processing": 2,
    "completed": 145,
    "failed": 3,
    "dead_letter": 1,
    "total": 161
  },
  "timestamp": "2026-05-28T10:30:00Z"
}
```

---

### 3.4 Discover and Trigger Reprocessing
```bash
# Enqueue mode: Find unprocessed videos and queue them
curl -X POST https://billpay.vercel.app/api/reprocess_trigger \
  -H "Authorization: Bearer YOUR_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "enqueue",
    "batchSize": 10,
    "offset": 0
  }'

# Worker mode: Delegate to worker processor (recommended)
curl -X POST https://billpay.vercel.app/api/reprocess_trigger \
  -H "Authorization: Bearer YOUR_SERVICE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "mode": "worker",
    "batchSize": 5,
    "concurrency": 2
  }'
```

---

## 4. Automatic Scheduling

### Option A: External Scheduler (Recommended)

Use a service like **EasyCron**, **AWS EventBridge**, or **Google Cloud Scheduler**:

```bash
POST https://your-supabase-url/functions/v1/video-reprocess-trigger
Headers:
  Authorization: Bearer YOUR_SERVICE_KEY
  x-internal-secret: YOUR_INTERNAL_SECRET

Body:
{
  "batchSize": 5,
  "concurrency": 2
}
```

**Suggested Schedule:**
- Every 15 minutes: `0/15 * * * *`
- Every hour: `0 * * * *`
- Adjust based on your video volume

---

### Option B: Use Supabase pg_cron Extension

First, create a **helper function** with your actual service key:

```sql
CREATE OR REPLACE FUNCTION trigger_video_reprocessing()
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  result TEXT;
BEGIN
  SELECT net.http_post(
    'https://billpay.vercel.app/api/reprocess_trigger',
    jsonb_build_object(
      'mode', 'worker',
      'batchSize', 5,
      'concurrency', 2
    ),
    jsonb_build_object(
      'Authorization', 'Bearer YOUR_ACTUAL_SERVICE_KEY',
      'Content-Type', 'application/json'
    )
  ) INTO result;
  
  RETURN result;
END;
$$;

-- Create scheduled job to trigger video reprocessing
SELECT cron.schedule(
  'trigger_video_reprocessing',
  '*/15 * * * *',  -- Every 15 minutes
  $$SELECT trigger_video_reprocessing()$$
);

-- View scheduled jobs
SELECT * FROM cron.job;

-- Unschedule if needed
SELECT cron.unschedule('trigger_video_reprocessing');
```

---

### Option C: GitHub Actions (Self-hosted)

Create `.github/workflows/video-reprocess.yml`:

```yaml
name: Video Reprocessing

on:
  schedule:
    - cron: '0/15 * * * *'  # Every 15 minutes
  workflow_dispatch:

jobs:
  reprocess:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger Video Reprocessing
        run: |
          curl -X POST ${{ secrets.SERVER_BASE_URL }}/api/reprocess_trigger \
            -H "Authorization: Bearer ${{ secrets.SUPABASE_SERVICE_KEY }}" \
            -H "Content-Type: application/json" \
            -d '{
              "mode": "worker",
              "batchSize": 5,
              "concurrency": 2
            }'
```

---

## 5. Job Lifecycle

```
PENDING → PROCESSING → COMPLETED
         ↓
         → FAILED → PENDING (retry with retry_count++)
                  ↓
                  → DEAD_LETTER (max retries exceeded)
```

### Job Status Explanations:

- **pending**: Waiting to be processed
- **processing**: Currently being processed by a worker
- **completed**: Successfully processed
- **failed**: Processing failed (will retry)
- **dead_letter**: Permanently failed (max retries exceeded)

### Fields Tracked:

```json
{
  "id": "uuid",
  "source_url": "original R2 URL",
  "status": "completed",
  "retry_count": 0,
  "max_retries": 3,
  "error_message": null,
  "merged_url": "final R2 URL",
  "video_id": "database video id",
  "created_at": "2026-05-28T10:00:00Z",
  "started_at": "2026-05-28T10:01:00Z",
  "completed_at": "2026-05-28T10:05:00Z",
  "processed_by": "worker-123456"
}
```

---

## 6. Troubleshooting

### No jobs being processed
1. Check database: `SELECT COUNT(*) FROM reprocess_jobs;`
2. Check function timeouts: `vercel.json` should have `maxDuration: 600`
3. Verify authentication: Ensure `SUPABASE_SERVICE_KEY` is correct
4. Check logs: Monitor Vercel & Supabase function logs

### Videos stuck in "processing"
1. Query for stuck jobs:
```sql
SELECT * FROM reprocess_jobs 
WHERE status = 'processing' 
AND started_at < NOW() - INTERVAL '30 minutes';
```

2. Reset stuck job:
```sql
UPDATE reprocess_jobs 
SET status = 'pending', started_at = NULL 
WHERE id = 'job-id' AND status = 'processing';
```

### Videos going to dead letter queue
1. Check error messages:
```sql
SELECT id, error_message, retry_count FROM reprocess_jobs 
WHERE status = 'dead_letter'
ORDER BY completed_at DESC;
```

2. Common errors:
   - **"Branding video not found"**: Check attachment bucket in R2
   - **"Timeout"**: Videos too large; increase function timeout
   - **"Memory exceeded"**: Reduce `concurrency` or `batchSize`

---

## 7. Performance Tuning

| Setting | Value | When to Adjust |
|---------|-------|-----------------|
| `maxDuration` | 600s | Increase if videos timeout |
| `memory` | 2048MB | Increase if FFmpeg runs out of memory |
| `concurrency` | 2 | Increase for better throughput (needs more memory) |
| `batchSize` | 5 | Increase to process more videos per trigger |
| Schedule | Every 15 min | Decrease interval for faster processing |

---

## 8. Monitoring Dashboard

Query to get daily stats:
```sql
SELECT 
  DATE(created_at) as date,
  status,
  COUNT(*) as count
FROM reprocess_jobs
GROUP BY DATE(created_at), status
ORDER BY date DESC;
```

---

## Summary of Changes

### Files Created:
- ✅ `supabase/migrations/20260328100000_add_reprocess_jobs_table.sql`
- ✅ `supabase/functions/video-reprocess-trigger/index.ts`
- ✅ `server/api/reprocess_worker.js`
- ✅ `server/api/reprocess_monitor.js`

### Files Modified:
- ✅ `server/vercel.json` (increased timeout & memory)
- ✅ `server/api/video/process.js` (added branding video fallback)
- ✅ `server/api/reprocess_enqueue.js` (improved with better responses)
- ✅ `server/api/reprocess_trigger.js` (added worker mode)

### Key Features:
- ✅ Persistent job queue with automatic retry
- ✅ Concurrent worker processing
- ✅ Error tracking & dead-letter queue
- ✅ Auto-triggering via scheduled functions
- ✅ Job status monitoring
- ✅ Branding video fallback mechanism

---

## Next Steps

1. **Apply the migration**: `npx supabase migration up`
2. **Deploy to Vercel**: `vercel --prod`
3. **Set up scheduling**: Choose Option A, B, or C from Section 4
4. **Monitor**: Check job status regularly via monitoring endpoint
