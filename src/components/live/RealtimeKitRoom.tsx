'use client';

import { useEffect, useRef, useState } from 'react';
import { useRealtimeKitClient, RealtimeKitProvider } from '@cloudflare/realtimekit-react';
import { RtkMeeting } from '@cloudflare/realtimekit-react-ui';
import styles from './GoLiveButton.module.css';

/**
 * RealtimeKitRoom — embeds the RealtimeKit SDK meeting UI.
 *
 * If `token` is provided (host or viewer), the meeting initializes automatically.
 * If `meetingId` only is provided (viewer joining an existing room), it fetches a
 * token from /api/realtimekit/join first.
 */
interface RealtimeKitRoomProps {
  /** The meeting token obtained from /api/realtimekit/start or /api/realtimekit/join */
  token?: string;
  /** Base URI for the RealtimeKit API (e.g. realtime.cloudflare.com) */
  baseURI?: string;
  /** Meeting ID — used when joining as a viewer without a pre-fetched token */
  meetingId?: string;
  /** If true, the user is the host (can publish). */
  isHost?: boolean;
  /** Callback when the meeting ends or the user leaves. */
  onLeave?: () => void;
  /** Style overrides for the container */
  className?: string;
}

export default function RealtimeKitRoom({
  token,
  baseURI = 'realtime.cloudflare.com',
  meetingId,
  isHost = false,
  onLeave,
  className,
}: RealtimeKitRoomProps) {
  const [meeting, initMeeting] = useRealtimeKitClient();
  const [localToken, setLocalToken] = useState<string | null>(token ?? null);
  const [loading, setLoading] = useState(!token);
  const [initError, setInitError] = useState<string | null>(null);
  const leftRef = useRef(false);

  // If no token but we have a meetingId, fetch a viewer token
  useEffect(() => {
    if (token || !meetingId || localToken) return;

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const res = await fetch('/api/realtimekit/join', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ meetingId }),
        });
        const data = await res.json();
        if (!cancelled) {
          if (data.enabled && data.token) {
            setLocalToken(data.token);
          } else {
            setInitError(data.reason || 'Failed to join meeting');
          }
        }
      } catch (e: any) {
        if (!cancelled) setInitError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [token, meetingId, localToken]);

  // Initialize meeting when token is available
  useEffect(() => {
    if (!localToken || meeting) return;

    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const m = await initMeeting({
          authToken: localToken,
          baseURI,
          defaults: {
            audio: isHost,
            video: isHost,
          },
        });

        if (!cancelled && m) {
          await m.join();
        }
      } catch (e: any) {
        if (!cancelled) setInitError(e.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => { cancelled = true; };
  }, [localToken, meeting, initMeeting, baseURI, isHost]);

  // Notify parent when the component unmounts (user navigated away)
  useEffect(() => {
    return () => {
      if (!leftRef.current) {
        leftRef.current = true;
        onLeave?.();
      }
    };
  }, [onLeave]);

  if (initError) {
    return (
      <div className={`${styles.rtkContainer} ${className ?? ''}`}>
        <div className={styles.rtkError}>
          <p>Unable to join live room</p>
          <p className={styles.rtkErrorDetail}>{initError}</p>
        </div>
      </div>
    );
  }

  if (loading && !meeting) {
    return (
      <div className={`${styles.rtkContainer} ${className ?? ''}`}>
        <div className={styles.rtkLoading}>
          <div className={styles.rtkSpinner} />
          <p>Connecting to live room...</p>
        </div>
      </div>
    );
  }

  return (
    <RealtimeKitProvider value={meeting}>
      <div className={`${styles.rtkContainer} ${className ?? ''}`}>
        <RtkMeeting meeting={meeting!} mode="fill" />
      </div>
    </RealtimeKitProvider>
  );
}
