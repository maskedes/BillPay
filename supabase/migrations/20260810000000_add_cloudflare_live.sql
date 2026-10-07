-- ============================================================================
-- CLOUDFLARE STREAM LIVE - production-grade real-time streaming
--   * adds the 'cloudflare' provider (WHIP ingest -> HLS playback)
--   * stores the HLS playback URL on the session so viewers can tune in
-- ============================================================================
BEGIN;

-- 1) Allow the 'cloudflare' provider value
ALTER TABLE public.live_sessions
    DROP CONSTRAINT IF EXISTS live_sessions_provider_check;

ALTER TABLE public.live_sessions
    ADD CONSTRAINT live_sessions_provider_check
    CHECK (provider IN ('peerjs', 'hls', 'file', 'cloudflare'));

-- 2) Store the HLS manifest URL for Cloudflare streams (and any HLS source)
ALTER TABLE public.live_sessions
    ADD COLUMN IF NOT EXISTS playback_url text;

COMMIT;
