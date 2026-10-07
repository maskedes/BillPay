"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, RotateCcw } from 'lucide-react';
import Hls from 'hls.js';
import styles from './ModernPlayer.module.css';
import {
  getPreferredQuality,
  pickHlsLevelIndex,
  pickRenditionSrc,
  subscribeToPreferredQuality,
  VideoRenditions,
} from '@/lib/playbackQuality';

interface ModernPlayerProps {
  src: string;
  poster?: string;
  autoPlay?: boolean;
  /** Pre-transcoded 480p/720p/1080p files (videos.renditions). */
  renditions?: VideoRenditions;
}

const ModernPlayer = ({ src, poster, autoPlay = true, renditions }: ModernPlayerProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false); // User requested audio enabled by default
  const [showControls, setShowControls] = useState(true);
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  // Refs so the quality subscription inside the setup effect never goes stale.
  const srcPropRef = useRef(src);
  srcPropRef.current = src;
  const renditionsRef = useRef(renditions);
  renditionsRef.current = renditions;
  // Playback position captured right before a quality-driven source swap.
  const pendingResumeRef = useRef<{ time: number; paused: boolean; muted: boolean } | null>(null);

  // The actual file being played: original source or a preferred rendition.
  const [activeSrc, setActiveSrc] = useState(() =>
    pickRenditionSrc(src, renditions, getPreferredQuality())
  );

  useEffect(() => {
    setActiveSrc(pickRenditionSrc(src, renditions, getPreferredQuality()));
  }, [src, renditions]);

  const applyPreferredQuality = useCallback((hls: Hls | null) => {
    if (!hls) return;
    // -1 lets hls.js adapt freely; otherwise lock to the closest level.
    hls.currentLevel = pickHlsLevelIndex(hls.levels, getPreferredQuality());
  }, []);

  const resetControlsTimeout = useCallback(() => {
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    setShowControls(true);
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 1500); // 1.5 seconds of dormancy
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const handlePlay = () => setIsPlaying(true);
    const handlePause = () => setIsPlaying(false);
    const handleTimeUpdate = () => {
      if (video.duration) {
        setProgress((video.currentTime / video.duration) * 100);
      }
    };

    const handleError = () => {
      console.error("ModernPlayer: Video failed to load.");
      setLoadError(true);
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('error', handleError);

    // Set up the source (branding/preroll removed); autoplay only when enabled.
    try {
      const isHls = /\.m3u8($|\?)/i.test(activeSrc);

      if (isHls && Hls.isSupported()) {
        // HLS via hls.js so the preferred quality setting can pick the level.
        video.muted = true; // Mute so browsers allow autoplay
        video.removeAttribute('src');
        video.load();

        const hls = new Hls();
        hlsRef.current = hls;
        hls.loadSource(activeSrc);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          applyPreferredQuality(hls);
          if (autoPlay) {
            video.play().catch((err) => {
              if (err.name !== 'AbortError' && err.name !== 'NotSupportedError') {
                console.warn('Autoplay blocked/failed:', err);
              }
            });
          }
        });

        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
            hls.startLoad();
          } else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            setLoadError(true);
          }
        });
      } else {
        // Progressive source. When a quality switch just happened we restore
        // the previous position/state instead of restarting from zero.
        const resume = pendingResumeRef.current;
        pendingResumeRef.current = null;

        video.src = activeSrc;
        video.muted = resume ? resume.muted : true;
        video.load();

        const startPlayback = () => {
          if (resume) {
            if (
              resume.time > 0 &&
              Number.isFinite(video.duration) &&
              video.duration > 0
            ) {
              video.currentTime = Math.min(resume.time, Math.max(video.duration - 0.2, 0));
            }
            if (!resume.paused) {
              video.play().catch((err) => {
                if (err.name !== 'AbortError' && err.name !== 'NotSupportedError') {
                  console.warn('Autoplay blocked/failed:', err);
                }
              });
            }
          } else if (autoPlay) {
            video.play().catch((err) => {
              if (err.name !== 'AbortError' && err.name !== 'NotSupportedError') {
                console.warn('Autoplay blocked/failed:', err);
              }
            });
          }
        };

        if (video.readyState >= 1) {
          startPlayback();
        } else {
          video.addEventListener('loadedmetadata', startPlayback, { once: true });
        }
      }
    } catch (err) {
      console.warn('Autoplay error:', err);
    }

    // Re-apply the saved quality preference whenever it changes.
    const unsubscribeQuality = subscribeToPreferredQuality(() => {
      if (hlsRef.current) {
        // HLS stream: lock/unlock the level directly.
        applyPreferredQuality(hlsRef.current);
        return;
      }
      // Progressive source: swap to the rendition matching the new preference.
      const next = pickRenditionSrc(srcPropRef.current, renditionsRef.current, getPreferredQuality());
      if (next !== activeSrc) {
        const videoEl = videoRef.current;
        if (videoEl) {
          pendingResumeRef.current = {
            time: videoEl.currentTime,
            paused: videoEl.paused,
            muted: videoEl.muted,
          };
        }
        setActiveSrc(next);
      }
    });

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('error', handleError);
      // (ended listener removed with branding)
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
      unsubscribeQuality();
      hlsRef.current?.destroy();
      hlsRef.current = null;
    };
  }, [autoPlay, activeSrc, applyPreferredQuality]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (videoRef.current.paused) {
        if ((!videoRef.current.src || videoRef.current.src.length === 0) && !hlsRef.current) {
          console.warn("ModernPlayer: No video source to play.");
          return;
        }
        videoRef.current.play().catch(err => {
          if (err.name !== 'AbortError') {
             console.error("ModernPlayer Play Error:", err);
          }
        });
      } else {
        videoRef.current.pause();
      }
    }
    resetControlsTimeout();
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
    resetControlsTimeout();
  };

  const handleContainerClick = () => {
    if (!showControls) {
      resetControlsTimeout();
    } else {
      setShowControls(false);
    }
  };

  const handleMouseMove = () => {
    resetControlsTimeout();
  };

  // hls.js needs full control of the media element; native HLS (Safari/iOS)
  // still relies on the src attribute.
  const isHlsSrc = /\.m3u8($|\?)/i.test(activeSrc);
  const useNativeSrc = !isHlsSrc || !Hls.isSupported();

  return (
    <div 
      className={styles.container} 
      onClick={handleContainerClick}
      onMouseMove={handleMouseMove}
      onTouchStart={handleMouseMove} // Handle touch screens
      style={{ '--progress': `${progress}%` } as React.CSSProperties}
    >
      <video
        ref={videoRef}
        src={useNativeSrc ? activeSrc : undefined}
        poster={poster}
        playsInline
        className={styles.video}
        onEnded={() => setShowControls(true)}
      />

      {loadError && (
        <div className={styles.errorOverlay}>
          <div className={styles.errorIcon}>⚠️</div>
          <p>This video could not be loaded.</p>
          <p className={styles.errorSub}>Please check your internet connection or DNS settings.</p>
          <button className={styles.retryBtn} onClick={() => window.location.reload()}>Retry</button>
        </div>
      )}

      {/* Overlay UI */}
      <div className={`${styles.overlay} ${showControls ? styles.visible : styles.hidden}`}>
        <div className={styles.topBar}>
          {/* Potential for title or extra info */}
        </div>

        <div className={styles.centerControls} onClick={togglePlay}>
          {isPlaying ? (
             <Pause size={24} color="white" className={styles.centerIcon} />
          ) : (
             <Play size={24} color="white" className={styles.centerIcon} fill="white" />
          )}
        </div>

        <div className={styles.bottomBar} onClick={(e) => e.stopPropagation()}>
          <div className={styles.progressContainer}>
            <div className={styles.progressBar} />
          </div>
          
          <div className={styles.controlsRow}>
            <div className={styles.leftGroup}>
              <button 
                onClick={togglePlay} 
                className={styles.iconBtn}
                title={isPlaying ? "Pause" : "Play"}
                aria-label={isPlaying ? "Pause" : "Play"}
              >
                {isPlaying ? <Pause size={24} /> : <Play size={24} fill="currentColor" />}
              </button>
              <button 
                onClick={toggleMute} 
                className={styles.iconBtn}
                title={isMuted ? "Unmute" : "Mute"}
                aria-label={isMuted ? "Unmute" : "Mute"}
              >
                {isMuted ? <VolumeX size={24} /> : <Volume2 size={24} />}
              </button>
            </div>

            <div className={styles.rightGroup}>
              <button 
                onClick={() => videoRef.current?.requestFullscreen()} 
                className={styles.iconBtn}
                title="Fullscreen"
                aria-label="Fullscreen"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className="bi bi-arrows-fullscreen" viewBox="0 0 16 16">
                  <path fillRule="evenodd" d="M5.828 10.172a.5.5 0 0 0-.707 0l-4.096 4.096V11.5a.5.5 0 0 0-1 0v3.975a.5.5 0 0 0 .5.5H4.5a.5.5 0 0 0 0-1H1.732l4.096-4.096a.5.5 0 0 0 0-.707m4.344 0a.5.5 0 0 1 .707 0l4.096 4.096V11.5a.5.5 0 1 1 1 0v3.975a.5.5 0 0 1-.5.5H11.5a.5.5 0 0 1 0-1h2.768l-4.096-4.096a.5.5 0 0 1 0-.707m0-4.344a.5.5 0 0 0 .707 0l4.096-4.096V4.5a.5.5 0 1 0 1 0V.525a.5.5 0 0 0-.5-.5H11.5a.5.5 0 0 0 0 1h2.768l-4.096 4.096a.5.5 0 0 0 0 .707m-4.344 0a.5.5 0 0 1-.707 0L1.025 1.732V4.5a.5.5 0 0 1-1 0V.525a.5.5 0 0 1 .5-.5H4.5a.5.5 0 0 1 0 1H1.732l4.096 4.096a.5.5 0 0 1 0 .707"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModernPlayer;
