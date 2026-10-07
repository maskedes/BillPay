"use client";

import { useEffect, useRef, useState } from 'react';
import { Peer } from 'peerjs';
import Hls from 'hls.js';
import { Volume2, VolumeX, Users, WifiOff, Loader2 } from 'lucide-react';
import LiveIcon from '@/components/icons/LiveIcon';
import styles from './LivePlayer.module.css';
import { LiveProvider } from '@/lib/liveStream';
import {
  getPreferredQuality,
  pickHlsLevelIndex,
  subscribeToPreferredQuality,
} from '@/lib/playbackQuality';

export type LiveStatus = 'connecting' | 'live' | 'offline' | 'error';

interface LivePlayerProps {
  provider: LiveProvider;
  src: string;                       // PeerJS peer id OR HLS/file URL
  title?: string;
  poster?: string;
  autoPlay?: boolean;
  muted?: boolean;
  controls?: boolean;
  showBadge?: boolean;
  viewerCount?: number;
  className?: string;
  onStatusChange?: (status: LiveStatus) => void;
}

export default function LivePlayer({
  provider,
  src,
  title,
  poster,
  autoPlay = true,
  muted = true,
  controls = true,
  showBadge = true,
  viewerCount = 0,
  className,
  onStatusChange,
}: LivePlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const peerRef = useRef<Peer | null>(null);
  const callRef = useRef<{ close: () => void } | null>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [status, setStatus] = useState<LiveStatus>('connecting');
  const [isMuted, setIsMuted] = useState(muted);

  const report = (next: LiveStatus) => {
    setStatus(next);
    onStatusChange?.(next);
  };

  // --- WebRTC (PeerJS) one-way viewer --------------------------------
  const setupPeerViewer = () => {
    if (!videoRef.current) return;

    const peer = new Peer(); // viewer gets its own random id
    peerRef.current = peer;

    const timer = window.setTimeout(() => {
      if (statusRef.current === 'connecting') report('offline');
    }, 12000);

    peer.on('open', () => {
      // A viewer has no outbound media, so we use an empty stream.
      const dummyStream = new MediaStream();
      const call = peer.call(src, dummyStream);
      callRef.current = call;

      call.on('stream', (stream) => {
        window.clearTimeout(timer);
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.muted = muted;
          videoRef.current
            .play()
            .then(() => report('live'))
            .catch(() => report('live'));
        }
      });

      call.on('close', () => report('offline'));
      call.on('error', () => report('offline'));
    });

    peer.on('error', (err: any) => {
      // The broadcaster isn't reachable (offline) or id is invalid.
      if (err?.type === 'peer-unavailable' || err?.type === 'unavailable-id') {
        window.clearTimeout(timer);
        report('offline');
      } else if (err?.type === 'network') {
        window.clearTimeout(timer);
        report('offline');
      }
    });
  };

  // Track current status for the timeout closure above.
  const statusRef = useRef<LiveStatus>('connecting');
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  // --- HLS / file playback -------------------------------------------
  const applyPreferredQuality = (hls: Hls) => {
    // -1 lets hls.js adapt freely; otherwise lock to the closest level.
    hls.currentLevel = pickHlsLevelIndex(hls.levels, getPreferredQuality());
  };

  const setupHlsOrFile = () => {
    const video = videoRef.current;
    if (!video) return;

    const isHls = /\.m3u8($|\?)/i.test(src) || provider === 'hls';

    if (isHls) {
      if (Hls.isSupported()) {
        const hls = new Hls({
          liveDurationInfinity: true,
          lowLatencyMode: true,
          backBufferLength: 30,
        });
        hlsRef.current = hls;
        hls.loadSource(src);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          applyPreferredQuality(hls);
          video.muted = muted;
          video
            .play()
            .then(() => report('live'))
            .catch(() => report('live'));
        });

        hls.on(Hls.Events.ERROR, (_evt, data) => {
          if (data.fatal) {
            if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
              hls.startLoad();
            } else {
              report('error');
            }
          }
        });
      } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
        // Native HLS (Safari / iOS)
        video.src = src;
        video.muted = muted;
        video
          .play()
          .then(() => report('live'))
          .catch(() => report('error'));
        video.addEventListener('error', () => report('error'));
      } else {
        report('error');
      }
    } else {
      // Direct file (mp4 / webm)
      video.src = src;
      video.muted = muted;
      video
        .play()
        .then(() => report('live'))
        .catch(() => report('error'));
      video.addEventListener('error', () => report('error'));
    }
  };

  useEffect(() => {
    if (provider === 'peerjs') {
      setupPeerViewer();
    } else {
      setupHlsOrFile();
    }

    // Re-apply the saved quality preference whenever it changes.
    const unsubscribeQuality = subscribeToPreferredQuality(() => {
      if (hlsRef.current) applyPreferredQuality(hlsRef.current);
    });

    return () => {
      unsubscribeQuality();
      callRef.current?.close();
      peerRef.current?.destroy();
      hlsRef.current?.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, src]);

  const toggleMute = () => {
    if (!videoRef.current) return;
    const next = !isMuted;
    videoRef.current.muted = next;
    setIsMuted(next);
  };

  return (
    <div className={`${styles.wrapper} ${className || ''}`}>
      <video
        ref={videoRef}
        className={styles.video}
        poster={poster}
        playsInline
        autoPlay={autoPlay}
        muted={muted}
        controls={controls}
      />

      {status === 'connecting' && (
        <div className={styles.statusOverlay}>
          <Loader2 size={28} className={styles.spinner} />
          <span>Connecting to live stream…</span>
        </div>
      )}

      {status === 'offline' && (
        <div className={styles.statusOverlay}>
          <WifiOff size={28} />
          <span>Stream is offline</span>
        </div>
      )}

      {status === 'error' && (
        <div className={styles.statusOverlay}>
          <WifiOff size={28} />
          <span>Unable to play this stream</span>
        </div>
      )}

      {showBadge && status === 'live' && (
        <div className={styles.topBar}>
          <span className={styles.liveBadge}>
            <LiveIcon size={12} /> LIVE
          </span>
          {viewerCount > 0 && (
            <span className={styles.viewerBadge}>
              <Users size={12} /> {viewerCount.toLocaleString()}
            </span>
          )}
        </div>
      )}

      {controls && status === 'live' && (
        <button
          type="button"
          className={styles.muteBtn}
          onClick={toggleMute}
          aria-label={isMuted ? 'Unmute' : 'Mute'}
        >
          {isMuted ? <VolumeX size={18} /> : <Volume2 size={18} />}
        </button>
      )}
    </div>
  );
}
