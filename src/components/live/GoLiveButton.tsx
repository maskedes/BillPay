"use client";

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import {
  upsertLiveSession,
  heartbeatLiveSession,
  endLiveSession,
  buildWatchUrl,
  HEARTBEAT_INTERVAL_MS,
} from '@/lib/liveStream';
import {
  X,
  Copy,
  Check,
  Users,
  Link2,
  Loader2,
} from 'lucide-react';
import LiveIcon from '@/components/icons/LiveIcon';
import RealtimeKitRoom from '@/components/live/RealtimeKitRoom';
import styles from './GoLiveButton.module.css';

export default function GoLiveButton() {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [broadcasting, setBroadcasting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [viewers, setViewers] = useState(0);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // RealtimeKit state
  const [rtkToken, setRtkToken] = useState<string | null>(null);
  const [rtkMeetingId, setRtkMeetingId] = useState<string | null>(null);
  const [rtkBaseURI, setRtkBaseURI] = useState('realtime.cloudflare.com');
  const rtkMeetingIdRef = useRef<string | null>(null);

  const sessionIdRef = useRef<string | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const viewerRef = useRef(0);

  // ------------------------------------------------------------------
  // AUTO-CLEANUP: when the user closes the tab or navigates away while
  // live, end the RealtimeKit meeting and delete the session row.
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!broadcasting) return;

    const cleanup = () => {
      // End the RealtimeKit meeting server-side.
      const rtkMid = rtkMeetingIdRef.current;
      if (rtkMid) {
        const payload = JSON.stringify({ meetingId: rtkMid });
        if (navigator.sendBeacon) {
          navigator.sendBeacon(
            '/api/realtimekit/stop',
            new Blob([payload], { type: 'application/json' })
          );
        } else {
          fetch('/api/realtimekit/stop', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
          }).catch(() => {});
        }
      }

      const sid = sessionIdRef.current;
      if (sid) endLiveSession(sid).catch(() => {});
    };

    window.addEventListener('beforeunload', cleanup);
    return () => {
      window.removeEventListener('beforeunload', cleanup);
      cleanup();
    };
  }, [broadcasting]);

  // Load current user once.
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const closeModal = () => {
    setOpen(false);
    setTitle('');
    setError(null);
    setShareUrl(null);
    setCopied(false);
    setRtkToken(null);
    setRtkMeetingId(null);
    rtkMeetingIdRef.current = null;
  };

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    };
  }, []);

  /** Start a RealtimeKit live session. */
  const goLive = async () => {
    setStarting(true);
    setError(null);

    try {
      const token = (await supabase.auth.getSession()).data.session?.access_token;
      const res = await fetch('/api/realtimekit/start', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          title: title.trim() || 'Live Stream',
          uid: userId || undefined,
        }),
      });
      const data = await res.json();

      if (data.enabled && data.meetingId && data.token) {
        setRtkToken(data.token);
        setRtkMeetingId(data.meetingId);
        setRtkBaseURI(data.baseURI || 'realtime.cloudflare.com');
        rtkMeetingIdRef.current = data.meetingId;

        const session = await upsertLiveSession({
          user_id: userId,
          stream_key: data.meetingId,
          title: title.trim() || 'Live Stream',
          provider: 'realtimekit',
        });
        if (session) {
          sessionIdRef.current = session.id;
          heartbeatLiveSession(session.id, 0);
        }

        heartbeatRef.current = setInterval(() => {
          if (sessionIdRef.current) {
            heartbeatLiveSession(sessionIdRef.current, viewerRef.current);
          }
        }, HEARTBEAT_INTERVAL_MS);

        setBroadcasting(true);
        setShareUrl(
          buildWatchUrl('realtimekit', data.meetingId, title.trim() || 'Live Stream')
        );
        setStarting(false);
        return;
      }

      setError(data?.reason || 'RealtimeKit is not available. Please try again later.');
    } catch (err: any) {
      console.error('Go live failed:', err);
      setError(err?.message || 'Failed to start the stream. Please try again.');
    } finally {
      setStarting(false);
    }
  };

  /** End the RealtimeKit session cleanly. */
  const stopBroadcast = async () => {
    setBroadcasting(false);
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    heartbeatRef.current = null;

    const sessionId = sessionIdRef.current;
    sessionIdRef.current = null;

    if (rtkMeetingIdRef.current) {
      try {
        await fetch('/api/realtimekit/stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ meetingId: rtkMeetingIdRef.current }),
        });
      } catch {}
      rtkMeetingIdRef.current = null;
      setRtkToken(null);
      setRtkMeetingId(null);
    }

    if (sessionId) await endLiveSession(sessionId).catch(() => {});
    setViewers(0);
    setShareUrl(null);
    setOpen(false);
  };

  const copyLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(window.location.origin + shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button
        type="button"
        className={styles.goLiveBtn}
        onClick={() => setOpen(true)}
        disabled={broadcasting}
      >
        {broadcasting ? <span className={styles.liveDot} /> : <LiveIcon size={18} />}
        {broadcasting ? 'ON AIR' : 'GO LIVE'}
      </button>

      {open && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <header className={styles.modalHeader}>
              <h2>Go Live</h2>
              <button type="button" className={styles.closeBtn} onClick={closeModal} aria-label="Close">
                <X size={20} />
              </button>
            </header>

            <div className={styles.modalBody}>
              {!broadcasting ? (
                /* Pre-stream: title input + start */
                <>
                  <input
                    type="text"
                    className={styles.titleInput}
                    placeholder="Stream title (e.g. 'Morning chat ☀️')"
                    value={title}
                    maxLength={80}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <div className={styles.actions}>
                    <button type="button" className={styles.backBtn} onClick={closeModal}>Cancel</button>
                    <button type="button" className={styles.startBtn} onClick={goLive} disabled={starting}>
                      {starting ? <Loader2 size={18} className={styles.spin} /> : <LiveIcon size={18} />}
                      {starting ? 'Starting...' : 'Go Live'}
                    </button>
                  </div>
                </>
              ) : (
                /* On-air: RealtimeKit room + share link */
                <>
                  {rtkToken && (
                    <div className={styles.onAirBox}>
                      <RealtimeKitRoom
                        token={rtkToken}
                        baseURI={rtkBaseURI}
                        isHost={true}
                        className={styles.rtkRoom}
                        onLeave={stopBroadcast}
                      />
                      <span className={styles.onAirBadge}>
                        <span className={styles.liveDot} /> LIVE
                      </span>
                    </div>
                  )}

                  <div className={styles.streamInfo}>
                    <div className={styles.viewerStat}>
                      <Users size={16} /> {viewers.toLocaleString()} watching
                    </div>
                  </div>

                  <div className={styles.shareRow}>
                    <input
                      type="text"
                      readOnly
                      className={styles.shareInput}
                      value={shareUrl ? window.location.origin + shareUrl : ''}
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <button type="button" className={styles.copyBtn} onClick={copyLink}>
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className={styles.shareHint}>
                    <Link2 size={13} /> Share this link so viewers can watch.
                  </p>

                  <button type="button" className={styles.stopBtn} onClick={stopBroadcast}>
                    End Stream
                  </button>
                </>
              )}

              {error && <p className={styles.error}>{error}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
