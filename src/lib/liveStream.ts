import { supabase } from './supabase';

export type LiveProvider = 'peerjs' | 'hls' | 'file' | 'cloudflare' | 'realtimekit';

export interface LiveSession {
  id: string;
  user_id: string | null;
  stream_key: string;
  title: string;
  provider: LiveProvider;
  playback_url: string | null;
  thumbnail_url: string | null;
  category: string | null;
  is_live: boolean;
  viewer_count: number;
  started_at: string;
  last_heartbeat: string;
  created_at: string;
  profiles?: {
    username: string | null;
    avatar_url: string | null;
    is_verified?: boolean;
  } | null;
}

/** How old a session can be before we consider the stream offline. */
export const LIVE_STALE_AFTER_MS = 60_000;

/** How often broadcasters refresh their heartbeat / viewer count. */
export const HEARTBEAT_INTERVAL_MS = 10_000;

/** Generate a unique, human-friendly PeerJS stream key. */
export function generateStreamKey(): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `bp-live-${Date.now().toString(36)}-${rand}`;
}

// ============================================================================
// SERVER-SIDE HELPERS (used inside server components / route handlers)
// ============================================================================

/** Fetch all currently-active live sessions with the broadcaster profile. */
export async function getLiveSessions(limit = 30): Promise<LiveSession[]> {
  const cutoff = new Date(Date.now() - LIVE_STALE_AFTER_MS).toISOString();

  const { data, error } = await supabase
    .from('live_sessions')
    .select(`
      *,
      profiles:user_id (username, avatar_url, is_verified)
    `)
    .eq('is_live', true)
    .gte('last_heartbeat', cutoff)
    .order('viewer_count', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Error fetching live sessions:', error);
    return [];
  }

  return (data as LiveSession[]) || [];
}

/** Fetch a single live session by ID (for the watch page). */
export async function getLiveSessionById(id: string): Promise<LiveSession | null> {
  const { data, error } = await supabase
    .from('live_sessions')
    .select('*, profiles:user_id (username, avatar_url, is_verified)')
    .eq('id', id)
    .single();
  if (error) return null;
  return data as LiveSession;
}

// ============================================================================
// CLIENT-SIDE HELPERS (used inside "use client" components)
// ============================================================================

/** Register a new live session when a broadcaster goes live. */
export async function upsertLiveSession(input: {
  user_id: string | null;
  stream_key: string;
  title: string;
  provider: LiveProvider;
  thumbnail_url?: string | null;
  category?: string | null;
  viewer_count?: number;
}): Promise<LiveSession | null> {
  const { data, error } = await supabase
    .from('live_sessions')
    .insert({
      user_id: input.user_id,
      stream_key: input.stream_key,
      title: input.title,
      provider: input.provider,
      thumbnail_url: input.thumbnail_url ?? null,
      category: input.category ?? null,
      viewer_count: input.viewer_count ?? 0,
    })
    .select()
    .single();

  if (error) {
    console.error('Error creating live session:', error);
    return null;
  }
  return data as LiveSession;
}

/** Keep a session alive and push the current viewer count. */
export async function heartbeatLiveSession(
  sessionId: string,
  viewerCount: number
): Promise<void> {
  const { error } = await supabase
    .from('live_sessions')
    .update({
      viewer_count: viewerCount,
      last_heartbeat: new Date().toISOString(),
    })
    .eq('id', sessionId);

  if (error) {
    console.warn('Heartbeat failed:', error.message);
  }
}

/** Delete the session row entirely when broadcaster ends the stream. */
export async function endLiveSession(sessionId: string): Promise<void> {
  const { error } = await supabase.from('live_sessions').delete().eq('id', sessionId);
  if (error) console.warn('Failed to delete live session:', error.message);
}

/** Delete any sessions whose heartbeat is older than the stale threshold. */
export async function cleanupDeadSessions(): Promise<void> {
  const cutoff = new Date(Date.now() - LIVE_STALE_AFTER_MS).toISOString();
  const { error } = await supabase
    .from('live_sessions')
    .delete()
    .or(`last_heartbeat.lt.${cutoff},is_live.eq.false`);
  if (error) console.warn('Cleanup failed:', error.message);
}

/** Build a shareable watch URL for a live session. */
export function buildWatchUrl(
  provider: LiveProvider,
  src: string,
  title?: string
): string {
  const params = new URLSearchParams({ provider, src });
  if (title) params.set('title', title);
  return `/live/watch?${params.toString()}`;
}

/** Resolve the URL a viewer should play for a given session. */
export function resolvePlaybackUrl(session: Pick<LiveSession, 'provider' | 'playback_url' | 'stream_key'>): string {
  if (session.provider === 'cloudflare') {
    return session.playback_url || session.stream_key;
  }
  if (session.provider === 'realtimekit') {
    // stream_key stores the RealtimeKit meetingId
    return session.stream_key;
  }
  return session.stream_key;
}