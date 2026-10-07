"use client";

import { useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import LivePlayer from '@/components/live/LivePlayer';
import RealtimeKitRoom from '@/components/live/RealtimeKitRoom';
import { LiveProvider } from '@/lib/liveStream';
import { Users, ArrowLeft, MessageCircle } from 'lucide-react';
import LiveIcon from '@/components/icons/LiveIcon';
import styles from './watch.module.css';

interface WatchClientProps {
  initialProvider: string;
  initialSrc: string;
  initialTitle: string;
}

export default function WatchClient({
  initialProvider,
  initialSrc,
  initialTitle,
}: WatchClientProps) {
  const router = useRouter();
  const [provider, setProvider] = useState<LiveProvider>(
    (['peerjs', 'hls', 'file', 'cloudflare', 'realtimekit'].includes(initialProvider) ? initialProvider : 'hls') as LiveProvider
  );
  const [src, setSrc] = useState(initialSrc);
  const [title, setTitle] = useState(initialTitle);
  const [isLive, setIsLive] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  const hasStream = src.trim().length > 0;

  const handleBack = useCallback(() => {
    router.push('/live');
  }, [router]);

  // ─── FULL-SCREEN PLAYER when stream is active ───
  if (hasStream) {
    return (
      <div className={styles.fullscreenPage}>
        {/* Player fills entire viewport */}
        <div className={styles.fsPlayerContainer}>
          {provider === 'realtimekit' ? (
            <RealtimeKitRoom
              meetingId={src}
              isHost={false}
              className={styles.fsRtkRoom}
            />
          ) : (
            <LivePlayer
              provider={provider}
              src={src}
              title={title}
              muted={false}
              controls
              showBadge={false}
              onStatusChange={(status) => setIsLive(status === 'live')}
            />
          )}
        </div>

        {/* Top overlay: back button + title + live badge + viewer count */}
        <div className={styles.fsTopBar}>
          <button className={styles.fsBackBtn} onClick={handleBack} aria-label="Back to live">
            <ArrowLeft size={20} />
          </button>

          <div className={styles.fsTitleGroup}>
            <span className={styles.fsTitle}>{title}</span>
            {isLive && (
              <span className={styles.fsLiveBadge}>
                <span className={styles.fsLiveDot} /> LIVE
              </span>
            )}
          </div>

          <span className={styles.fsProviderTag}>{provider.toUpperCase()}</span>
        </div>

        {/* Bottom overlay: chat toggle */}
        <div className={styles.fsBottomBar}>
          <button
            className={styles.fsChatToggle}
            onClick={() => setChatOpen(!chatOpen)}
          >
            <MessageCircle size={16} />
            {chatOpen ? 'Hide Chat' : 'Chat'}
          </button>
        </div>

        {/* Chat overlay panel */}
        {chatOpen && (
          <div className={styles.fsChatPanel}>
            <h3>Live Chat</h3>
            <p className={styles.fsChatHint}>
              Chat coming soon. Share the link to bring viewers in — they connect
              peer-to-peer with near zero latency.
            </p>
          </div>
        )}
      </div>
    );
  }

  // ─── PICKER MODE when no stream selected ───
  return (
    <div className={styles.pickerWrapper}>
      <div className={styles.picker}>
        <LiveIcon size={40} className={styles.pickerIcon} />
        <h2>No stream selected</h2>
        <p>
          To watch a live stream, click a card on the <strong>/live</strong> page, or
          paste an HLS stream URL below.
        </p>

        <div className={styles.pasteRow}>
          <input
            type="text"
            className={styles.pasteInput}
            placeholder="Paste an HLS stream URL (.m3u8) e.g. from Livepeer / Cloudflare / Mux"
            onChange={(e) => setSrc(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && e.currentTarget.value.trim()) {
                setProvider('hls');
                setTitle('Custom Stream');
              }
            }}
          />
        </div>
        <p className={styles.hint}>
          Or open the <strong>Live</strong> page, hit <strong>GO LIVE</strong>, then share your
          link to broadcast your camera in real time.
        </p>
      </div>
    </div>
  );
}