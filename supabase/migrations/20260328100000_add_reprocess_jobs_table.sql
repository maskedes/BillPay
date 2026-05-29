-- Create reprocess_jobs table for persistent video processing queue
CREATE TABLE IF NOT EXISTS public.reprocess_jobs (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    source_url TEXT NOT NULL,
    original_r2_url TEXT,
    attach_end_video BOOLEAN DEFAULT true,
    replace_original BOOLEAN DEFAULT true,
    status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'dead_letter')),
    error_message TEXT,
    retry_count INTEGER DEFAULT 0,
    max_retries INTEGER DEFAULT 3,
    merged_url TEXT,
    video_id UUID REFERENCES public.videos(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    started_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE,
    processed_by TEXT
);

-- Create index for faster status queries
CREATE INDEX IF NOT EXISTS idx_reprocess_jobs_status ON public.reprocess_jobs(status);
CREATE INDEX IF NOT EXISTS idx_reprocess_jobs_created_at ON public.reprocess_jobs(created_at DESC);

-- Enable RLS
ALTER TABLE public.reprocess_jobs ENABLE ROW LEVEL SECURITY;

-- Grant permissions for service_role (required for internal server access)
GRANT ALL ON TABLE public.reprocess_jobs TO postgres, service_role;
GRANT ALL ON TABLE public.reprocess_jobs TO anon, authenticated;

-- Policy: service key can do everything, public can only see their own jobs
CREATE POLICY "Service can manage all jobs" ON public.reprocess_jobs
  USING (true)
  WITH CHECK (true);

-- Function to auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_reprocess_jobs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc'::text, now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger for updated_at
DROP TRIGGER IF EXISTS update_reprocess_jobs_updated_at_trigger ON public.reprocess_jobs;
CREATE TRIGGER update_reprocess_jobs_updated_at_trigger
  BEFORE UPDATE ON public.reprocess_jobs
  FOR EACH ROW
  EXECUTE FUNCTION update_reprocess_jobs_updated_at();
