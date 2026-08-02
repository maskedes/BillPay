-- ============================================================================
-- LIVE SESSIONS - Real-time streaming registry
-- Providers supported (free):
--   * peerjs -> WebRTC peer-to-peer (broadcaster shares a PeerJS peer id)
--   * hls    -> any free/public HLS live stream URL (Livepeer, Cloudflare, Mux...)
--   * file   -> direct media file (mp4 / webm)
-- ============================================================================
BEGIN;

CREATE TABLE IF NOT EXISTS public.live_sessions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    stream_key text NOT NULL,                 -- PeerJS peer id OR HLS/file URL
    title text NOT NULL DEFAULT 'Untitled stream',
    provider text NOT NULL DEFAULT 'peerjs'
        CHECK (provider IN ('peerjs', 'hls', 'file')),
    thumbnail_url text,
    category text,
    is_live boolean NOT NULL DEFAULT true,
    viewer_count integer NOT NULL DEFAULT 0,
    started_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
    last_heartbeat timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
    created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

-- Speed up the "who is live right now" query
CREATE INDEX IF NOT EXISTS live_sessions_active_idx
    ON public.live_sessions (is_live, last_heartbeat DESC);

-- ============================================================================
-- ROW LEVEL SECURITY
-- ============================================================================
ALTER TABLE public.live_sessions ENABLE ROW LEVEL SECURITY;

-- Anyone (including anonymous visitors) can browse live sessions
CREATE POLICY "Live sessions are publicly viewable"
    ON public.live_sessions FOR SELECT
    USING (true);

-- Signed-in users manage their own streams
CREATE POLICY "Users can manage their own live sessions"
    ON public.live_sessions FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Allow guest broadcasters (not signed in) to start a stream
CREATE POLICY "Guests can start live sessions"
    ON public.live_sessions FOR INSERT
    WITH CHECK (user_id IS NULL);

-- ============================================================================
-- TABLE-LEVEL PERMISSIONS (RLS policies above still enforce row-level rules)
-- ============================================================================
GRANT SELECT, INSERT ON public.live_sessions TO anon, authenticated;
GRANT UPDATE, DELETE ON public.live_sessions TO authenticated;
GRANT ALL ON public.live_sessions TO service_role;

-- ============================================================================
-- REALTIME - live banner updates instantly when streams start/stop
-- ============================================================================
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = 'live_sessions'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.live_sessions;
    END IF;
EXCEPTION
    WHEN OTHERS THEN
        CREATE PUBLICATION supabase_realtime FOR TABLE public.live_sessions;
END $$;

COMMIT;
