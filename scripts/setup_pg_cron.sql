-- Drop old broken job
SELECT cron.unschedule('trigger_video_reprocessing');

-- Create helper function with your service key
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
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFwY2FqZ2prcWRnd29uYXpnY3B1Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3MTk0NTg4MywiZXhwIjoyMDg3NTIxODgzfQ.g5qW6AJECAJ_fo_kNI9D-6XWzqAmKm-vaUFkJ1PXzUU',
      'Content-Type', 'application/json'
    )
  ) INTO result;
  
  RETURN result;
END;
$$;

-- Schedule every 15 minutes
SELECT cron.schedule(
  'trigger_video_reprocessing',
  '*/15 * * * *',
  $$SELECT trigger_video_reprocessing()$$
);

-- Test it immediately
SELECT trigger_video_reprocessing();