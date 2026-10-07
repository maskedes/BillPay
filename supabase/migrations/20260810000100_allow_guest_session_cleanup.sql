-- ============================================================================
-- ALLOW ANON CLEANUP OF STALE GUEST SESSIONS
--   * Pre-existing bug: live_sessions RLS grants `anon` only SELECT + INSERT,
--     so the client-side cleanupDeadSessions() / endLiveSession() fail with
--     "permission denied for table live_sessions" on every poll.
--   * Result: stale guest streams (heartbeat older than 60s) linger in the
--     live banner forever as phantom "LIVE" cards.
--   * Fix: allow anon DELETE *only* for guest-owned sessions that are already
--     stale (heartbeat > 60s) or marked offline. Active broadcasts are safe:
--     their heartbeat is fresh, so the policy blocks deletion.
-- ============================================================================
BEGIN;

CREATE POLICY "Guests can remove stale guest sessions"
    ON public.live_sessions FOR DELETE
    USING (
        user_id IS NULL
        AND (
            last_heartbeat < (now() - interval '60 seconds')
            OR is_live = false
        )
    );

GRANT DELETE ON public.live_sessions TO anon;

COMMIT;
