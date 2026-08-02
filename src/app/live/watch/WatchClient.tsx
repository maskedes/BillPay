"use client";

import { useState } from 'react';
import LivePlayer from '@/components/live/LivePlayer';
import { LiveProvider } from '@/lib/liveStream';
import { Radio, Users } from 'lucide-react';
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
  const [provider, setProvider] = useState<LiveProvider>(
    (['peerjs', 'hls', 'file'].includes(initialProvider) ? initialProvider : 'hls') as LiveProvider
  );
  const [src, setSrc] = useState(initialSrc);
  const [title, setTitle] = useState(initialTitle);
  const [isLive, setIsLive] = useState(false);

  const hasStream = src.trim().length > 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>
          WATCH <span className={styles.liveTag}><span className={styles.dot} /> LIVE</span>
        </h1>
      </header>

      {hasStream ? (
        <>
          <div className={styles.playerBox}>
            <LivePlayer
              provider={provider}
              src={src}
              title={title}
              muted={false}
              controls
              showBadge
              onStatusChange={(status) => setIsLive(status === 'live')}
            />
          </div>

          <div className={styles.infoRow}>
            <div>
              <h2 className={styles.streamTitle}>{title}</h2>
              {isLive && (
                <span className={styles.watching}>
                  <Users size={14} /> Real-time stream
                </span>
              )}
            </div>
            <div className={styles.providerTag}>{provider.toUpperCase()}</div>
          </div>

          <div className={styles.chatBox}>
            <h3>Live Chat</h3>
            <p className={styles.chatHint}>
              Chat coming soon. Share your stream link to bring viewers in — they connect
              peer-to-peer with near zero latency.
            </p>
          </div>
        </>
      ) : (
        <div className={styles.picker}>
          <Radio size={40} className={styles.pickerIcon} />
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
      )}
    </div>
  );
}