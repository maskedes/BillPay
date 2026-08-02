"use client";

import { useCallback, useEffect, useRef, useState } from 'react';
import { Peer } from 'peerjs';
import { supabase } from '@/lib/supabase';
import {
  generateStreamKey,
  upsertLiveSession,
  heartbeatLiveSession,
  endLiveSession,
  buildWatchUrl,
  HEARTBEAT_INTERVAL_MS,
} from '@/lib/liveStream';
import {
  Radio,
  X,
  Video,
  Monitor,
  Copy,
  Check,
  Users,
  Link2,
  Loader2,
} from 'lucide-react';
import styles from './GoLiveButton.module.css';

type Mode = 'camera' | 'screen' | null;

export default function GoLiveButton() {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(null);
  const [title, setTitle] = useState('');
  const [previewing, setPreviewing] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [viewers, setViewers] = useState(0);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);

  const previewRef = useRef<HTMLVideoElement>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const peerRef = useRef<Peer | null>(null);
  const sessionIdRef = useRef<string | null>(null);
  const streamKeyRef = useRef<string | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const viewerRef = useRef(0);

  // ------------------------------------------------------------------
  // AUTO-CLEANUP: when the user closes the tab or navigates away while
  // live, hard-delete the session row so the table stays clean.
  // ------------------------------------------------------------------
  useEffect(() => {
    if (!broadcasting) return;

    const cleanup = () => {
      const sid = sessionIdRef.current;
      if (sid) {

        endLiveSession(sid).catch(() => {});
      }
      peerRef.current?.destroy();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };

    window.addEventListener('beforeunload', cleanup);
    return () => {
      window.removeEventListener('beforeunload', cleanup);
      // On unmount while broadcasting: delete the row from DB
      cleanup();
    };
  }, [broadcasting]);

  // Load current user once.
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);

  const closeModal = useCallback(() => {
    setOpen(false);
    setMode(null);
    setTitle('');
    setPreviewing(false);
    setError(null);
    setShareUrl(null);
    setCopied(false);
    // Stop any preview media that isn't being broadcast.
    if (localStreamRef.current && !broadcasting) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (previewRef.current) previewRef.current.srcObject = null;
  }, [broadcasting]);

  // Cleanup on unmount.
  useEffect(() => {
    return () => {
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
      peerRef.current?.destroy();
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  /** Acquire camera/mic or screen-share media for preview. */
  const startPreview = async (nextMode: Exclude<Mode, null>) => {
    setError(null);
    try {
      const constraints: MediaStreamConstraints =
        nextMode === 'screen'
          ? {
              video: { frameRate: 30, width: { ideal: 1920 }, height: { ideal: 1080 } },
              audio: true,
            }
          : {
              video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
              audio: true,
            };

      const stream = nextMode === 'screen'
        ? await navigator.mediaDevices.getDisplayMedia(constraints as DisplayMediaStreamOptions)
        : await navigator.mediaDevices.getUserMedia(constraints);

      // Clean up a previous preview first.
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = stream;
      setMode(nextMode);
      setPreviewing(true);
      if (previewRef.current) {
        previewRef.current.srcObject = stream;
        await previewRef.current.play().catch(() => {});
      }
    } catch (err: any) {
      setError(
        err?.name === 'NotAllowedError'
          ? 'Camera/microphone permission was denied.'
          : 'Could not access camera or screen. Please check permissions.'
      );
    }
  };

  /** Start the PeerJS broadcast + register the live session. */
  const goLive = async () => {
    if (!localStreamRef.current || !mode) return;
    setStarting(true);
    setError(null);

    try {
      const streamKey = generateStreamKey();
      streamKeyRef.current = streamKey;

      const peer = new Peer(streamKey);
      peerRef.current = peer;

      await new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('Timed out connecting to the free PeerJS cloud server.')), 15000);
        peer.on('open', () => { clearTimeout(timeout); resolve(); });
        peer.on('error', (err: any) => { clearTimeout(timeout); reject(err); });
      });

      // Serve the stream to anyone who calls us.
      peer.on('call', (call) => {
        viewerRef.current += 1;
        setViewers(viewerRef.current);
        call.answer(localStreamRef.current!);
        call.on('close', () => {
          viewerRef.current = Math.max(0, viewerRef.current - 1);
          setViewers(viewerRef.current);
        });
      });

      // Register in Supabase so the live banner can find us.
      const session = await upsertLiveSession({
        user_id: userId,
        stream_key: streamKey,
        title: title.trim() || 'Live Stream',
        provider: 'peerjs',
      });

      if (session) {
        sessionIdRef.current = session.id;
        heartbeatLiveSession(session.id, 0);
      }

      // Keep the session alive + push viewer count.
      heartbeatRef.current = setInterval(() => {
        if (sessionIdRef.current) {
          heartbeatLiveSession(sessionIdRef.current, viewerRef.current);
        }
      }, HEARTBEAT_INTERVAL_MS);

      setBroadcasting(true);
      setShareUrl(buildWatchUrl('peerjs', streamKey, title.trim() || 'Live Stream'));
    } catch (err: any) {
      console.error('Go live failed:', err);
      setError(err?.message || 'Failed to start the broadcast. The free PeerJS cloud server may be unreachable.');
      peerRef.current?.destroy();
      peerRef.current = null;
    } finally {
      setStarting(false);
    }
  };

  /** Stop the broadcast cleanly. */
  const stopBroadcast = async () => {
    setBroadcasting(false);
    if (heartbeatRef.current) clearInterval(heartbeatRef.current);
    heartbeatRef.current = null;

    const sessionId = sessionIdRef.current;
    sessionIdRef.current = null;
    if (sessionId) await endLiveSession(sessionId);

    peerRef.current?.destroy();
    peerRef.current = null;
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    if (previewRef.current) previewRef.current.srcObject = null;
    setViewers(0);
    setShareUrl(null);
    setPreviewing(false);
    setMode(null);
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
        {broadcasting ? <span className={styles.liveDot} /> : <Radio size={18} />}
        {broadcasting ? 'ON AIR' : 'GO LIVE'}
      </button>

      {open && (
        <div className={styles.modalBackdrop} onClick={closeModal}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <header className={styles.modalHeader}>
              <h2>Go Live - Free Real-Time Streaming</h2>
              <button type="button" className={styles.closeBtn} onClick={closeModal} aria-label="Close">
                <X size={20} />
              </button>
            </header>

            <div className={styles.modalBody}>
              {/* Step 1: choose source */}
              {!previewing && !broadcasting && (
                <>
                  <p className={styles.hint}>
                    Broadcast from your browser using real-time WebRTC. Pick your camera or screen to start live.
                  </p>
                  <div className={styles.sourceGrid}>
                    <button type="button" className={styles.sourceCard} onClick={() => startPreview('camera')}>
                      <Video size={28} />
                      <span>Camera + Mic</span>
                    </button>
                    <button type="button" className={styles.sourceCard} onClick={() => startPreview('screen')}>
                      <Monitor size={28} />
                      <span>Screen Share</span>
                    </button>
                  </div>
                </>
              )}

              {/* Step 2: preview + title */}
              {previewing && !broadcasting && (
                <>
                  <div className={styles.previewBox}>
                    <video ref={previewRef} className={styles.previewVideo} playsInline muted />
                  </div>
                  <input
                    type="text"
                    className={styles.titleInput}
                    placeholder="Stream title (e.g. 'Morning chat â˜€ï¸')"
                    value={title}
                    maxLength={80}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                  <div className={styles.actions}>
                    <button type="button" className={styles.backBtn} onClick={closeModal}>Back</button>
                    <button type="button" className={styles.startBtn} onClick={goLive} disabled={starting}>
                      {starting ? <Loader2 size={18} className={styles.spin} /> : <Radio size={18} />}
                      {starting ? 'Starting...' : 'Start Broadcasting'}
                    </button>
                  </div>
                </>
              )}

              {/* Step 3: on air */}
              {broadcasting && (
                <>
                  <div className={styles.onAirBox}>
                    <video className={styles.previewVideo} playsInline muted autoPlay ref={(v) => { if (v) { v.srcObject = localStreamRef.current; v.play().catch(() => {}); } }} />
                    <span className={styles.onAirBadge}>
                      <span className={styles.liveDot} /> LIVE
                    </span>
                  </div>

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
                      value={window.location.origin + shareUrl}
                      onFocus={(e) => e.currentTarget.select()}
                    />
                    <button type="button" className={styles.copyBtn} onClick={copyLink}>
                      {copied ? <Check size={16} /> : <Copy size={16} />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className={styles.shareHint}>
                    <Link2 size={13} /> Share this link so viewers can watch in real time.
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
