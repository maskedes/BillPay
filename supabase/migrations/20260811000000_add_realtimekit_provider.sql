-- ============================================================================
-- REALTIMEKIT PROVIDER - Cloudflare RealtimeKit SFU-based interactive streaming
--   * adds 'realtimekit' to the allowed provider values
--   * RealtimeKit meetings use the existing stream_key column to store meetingId
-- ============================================================================
BEGIN;

-- Allow the 'realtimekit' provider value
ALTER TABLE public.live_sessions
    DROP CONSTRAINT IF EXISTS live_sessions_provider_check;

ALTER TABLE public.live_sessions
    ADD CONSTRAINT live_sessions_provider_check
    CHECK (provider IN ('peerjs', 'hls', 'file', 'cloudflare', 'realtimekit'));

COMMIT;
