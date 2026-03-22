-- Create video search cache table to prevent rate limiting and IP bans
CREATE TABLE IF NOT EXISTS public.video_search_cache (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    query_key TEXT UNIQUE NOT NULL, -- source:search_term
    results JSONB NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL
);

-- Enable RLS (Internal use only, but safe to have defaults)
ALTER TABLE public.video_search_cache ENABLE ROW LEVEL SECURITY;

-- Index for expiration cleanup
CREATE INDEX IF NOT EXISTS idx_video_search_cache_expires_at ON public.video_search_cache(expires_at);

-- COMMENT: This table stores external search results for 30 minutes to minimize traffic to third-party sites.
