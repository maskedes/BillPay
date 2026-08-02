"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  LiveSession,
  cleanupDeadSessions,
} from '@/lib/liveStream';
import LivePlayer, { LiveStatus } from './LivePlayer';
import GoLiveButton from './GoLiveButton';
import { CheckCircle2, Radio, Users, X } from 'lucide-react';
import styles from './LiveBanner.module.css';

interface LiveBannerProps {
  initialSessions: LiveSession[];
}

export default function LiveBanner({ initialSessions }: LiveBannerProps) {
  const [sessions, setSessions] = useState<LiveSession[]>(initialSessions);
  const [selected, setSelected] = useState<LiveSession | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Keep a stable copy of the selected session in case it updates.
  useEffect(() => {
    if (!selected) return;
    const sub = supabase
      .channel(`live-session-${selected.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'live_sessions', filter: `id=eq.${selected.id}` },
        (payload) => {
          const updated = payload.new as LiveSession;
          setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
          if (selected.id === updated.id) setSelected(updated);
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'live_sessions', filter: `id=eq.${selected.id}` },
        () => {
          setSessions((prev) => prev.filter((s) => s.id !== selected.id));
          setSelected(null);
        }
      )
      .subscribe();
    return () => { supabase.removeChannel(sub); };
  }, [selected?.id]);

  // ------------------------------------------------------------------
  // REALTIME: subscribe to all INSERT / UPDATE / DELETE on live_sessions
  // so the banner updates instantly when a broadcaster goes live or stops.
  // ------------------------------------------------------------------
  useEffect(() => {
    const channel = supabase
      .channel('live-sessions-global')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'live_sessions' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const next = payload.new as LiveSession;
            if (next.is_live) {
              setSessions((prev) => [next, ...prev.filter((s) => s.id !== next.id)]);
            }
          } else if (payload.eventType === 'DELETE') {
            setSessions((prev) => prev.filter((s) => s.id !== payload.old.id));
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as LiveSession;
            if (updated.is_live) {
              setSessions((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
            } else {
              // Soft-deleted: remove from view
              setSessions((prev) => prev.filter((s) => s.id !== updated.id));
            }
          }
        }
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, []);

  // ------------------------------------------------------------------
  // POLLING + AUTO-CLEANUP: every 15 s re-fetch active sessions and
  // delete any dead rows (heartbeat older than the stale threshold).
  // This catches guests whose tabs crashed or navigated away.
  // ------------------------------------------------------------------
  useEffect(() => {
    pollRef.current = setInterval(async () => {
      // First, purge dead rows from the DB.
      await cleanupDeadSessions();

      // Then fetch whatever remains.
      const { data } = await supabase
        .from('live_sessions')
        .select(`*, profiles:user_id (username, avatar_url, is_verified)`)
        .eq('is_live', true)
        .order('viewer_count', { ascending: false });

      if (data) {
        setSessions((data as LiveSession[]) || []);
      }
    }, 15_000);

    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const liveCount = useMemo(
    () => sessions.filter((s) => s.is_live).length,
    [sessions]
  );

  // Track per-card live status: remove cards whose HLS streams fail.
  const handleCardStatus = useCallback((id: string, status: LiveStatus) => {
    if (status === 'offline' || status === 'error') {
      setSessions((prev) => prev.filter((s) => s.id !== id));
    }
  }, []);

  return (
    <div className={styles.banner}>
      <div className={styles.toolbar}>
        <div className={styles.liveNow}>
          <span className={styles.pulseDot} />
          <strong>{liveCount}</strong> live now
        </div>
        <GoLiveButton />
      </div>

      {sessions.length > 0 ? (
        <div className={styles.grid}>
          {sessions.map((session) => (
            <button
              type="button"
              key={session.id}
              className={styles.card}
              onClick={() => setSelected(session)}
              aria-label={`Watch ${session.title}`}
            >
              <div className={styles.media}>
                {/* HLS/file: inline muted autoplay preview */}
                {session.provider !== 'peerjs' && !session.thumbnail_url && (
                  <LivePlayer
                    provider={session.provider}
                    src={session.stream_key}
                    title={session.title}
                    muted
                    autoPlay
                    controls={false}
                    showBadge={false}
                    className={styles.cardPlayer}
                    onStatusChange={(st) => handleCardStatus(session.id, st)}
                  />
                )}

                {/* PeerJS: show avatar/thumbnail (no inline preview for WebRTC) */}
                {session.provider === 'peerjs' && (
                  <div className={styles.thumbPlaceholder}>
                    {session.thumbnail_url ? (
                      <img src={session.thumbnail_url} alt={session.title} className={styles.thumbImg} />
                    ) : (
                      <Radio size={48} />
                    )}
                  </div>
                )}

                {/* HLS with thumbnail */}
                {session.provider !== 'peerjs' && session.thumbnail_url && (
                  <img src={session.thumbnail_url} alt={session.title} className={styles.thumbImg} />
                )}

                <span className={styles.liveTag}>
                  <span className={styles.tagDot} /> LIVE
                </span>
                {session.viewer_count > 0 && (
                  <span className={styles.viewerTag}>
                    <Users size={12} /> {session.viewer_count.toLocaleString()}
                  </span>
                )}
                <span className={styles.playOverlay}>
                  <Radio size={24} />
                </span>
              </div>

              <div className={styles.cardInfo}>
                <div className={styles.cardTitle} title={session.title}>
                  {session.title}
                </div>
                <div className={styles.cardMeta}>
                  <span className={styles.avatar}>
                    {session.profiles?.avatar_url ? (
                      <img src={session.profiles.avatar_url} alt="" />
                    ) : (
                      <Radio size={14} />
                    )}
                  </span>
                  <span className={styles.username}>
                    {session.profiles?.username || 'Guest streamer'}
                    {session.profiles?.is_verified && (
                      <CheckCircle2 size={13} className={styles.verified} />
                    )}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className={styles.empty}>
          <Radio size={48} />
          <h2>Be the first to go live!</h2>
          <p>
            Hit <strong>GO LIVE</strong> above to broadcast from your camera or screen in
            real-time. Viewers will see your stream appear here instantly.
          </p>
        </div>
      )}

      {/* Watch modal */}
      {selected && (
        <div className={styles.watchBackdrop} onClick={() => setSelected(null)}>
          <div className={styles.watchModal} onClick={(e) => e.stopPropagation()}>
            <header className={styles.watchHeader}>
              <div className={styles.watchTitle}>
                <span className={styles.liveTag}>
                  <span className={styles.tagDot} /> LIVE
                </span>
                <strong>{selected.title}</strong>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setSelected(null)}
                aria-label="Close"
              >
                <X size={20} />
              </button>
            </header>

            <div className={styles.watchPlayer}>
              <LivePlayer
                provider={selected.provider}
                src={selected.stream_key}
                title={selected.title}
                muted={false}
                controls
                showBadge
                viewerCount={selected.viewer_count}
              />
            </div>

            <div className={styles.watchFooter}>
              <div className={styles.watchMeta}>
                <span className={styles.avatar}>
                  {selected.profiles?.avatar_url ? (
                    <img src={selected.profiles.avatar_url} alt="" />
                  ) : (
                    <Radio size={14} />
                  )}
                </span>
                <div>
                  <div className={styles.username}>
                    {selected.profiles?.username || 'Guest streamer'}
                    {selected.profiles?.is_verified && (
                      <CheckCircle2 size={13} className={styles.verified} />
                    )}
                  </div>
                  <div className={styles.watchSub}>
                    <Users size={13} /> {selected.viewer_count.toLocaleString()} watching
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}