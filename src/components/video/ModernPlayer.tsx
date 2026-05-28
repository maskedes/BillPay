"use client";

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Play, Pause, Volume2, VolumeX, Maximize, RotateCcw } from 'lucide-react';
import styles from './ModernPlayer.module.css';

interface ModernPlayerProps {
  src: string;
  poster?: string;
  autoPlay?: boolean;
}

const ModernPlayer = ({ src, poster, autoPlay = true }: ModernPlayerProps) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false); // User requested audio enabled by default
  const [showControls, setShowControls] = useState(true);
  const [progress, setProgress] = useState(0);
  const [loadError, setLoadError] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const originalSrcRef = useRef<string>(src);
  const [isPreroll, setIsPreroll] = useState(false);

  const resetControlsTimeout = useCallback(() => {
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    setShowControls(true);
    controlsTimeoutRef.current = setTimeout(() => {
      if (videoRef.current && !videoRef.current.paused) {
        setShowControls(false);
      }
    }, 3000); // 3 seconds of dormancy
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
      // If preroll failed, switch to main once
      if (isPreroll && videoRef.current) {
        console.warn('Preroll failed, switching to main video');
        setIsPreroll(false);
        videoRef.current.src = originalSrcRef.current || src;
        // Restore user mute preference for main video
        videoRef.current.muted = isMuted;
        videoRef.current.load();
        videoRef.current.play().catch(() => {});
        return;
      }
      setLoadError(true);
    };

    video.addEventListener('play', handlePlay);
    video.addEventListener('pause', handlePause);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('error', handleError);

    // AutoPlay logic - attempt preroll first, then main src
    const PREROLL_ENDPOINT = '/api/branding-video';
    const tryPlayMain = () => {
      if (!video) return;
      video.src = originalSrcRef.current || src;
      setIsPreroll(false);
      video.load();
      video.play().catch((err) => {
        if (err.name !== 'AbortError' && err.name !== 'NotSupportedError') {
          console.warn('Autoplay main blocked/failed:', err);
        }
      });
    };

    if (autoPlay) {
      try {
        video.src = PREROLL_ENDPOINT;
        setIsPreroll(true);
        // Mute preroll so browsers allow autoplay
        video.muted = true;
        video.load();
        video.play().catch(() => {
          // preroll couldn't autoplay; try main
          tryPlayMain();
        });
      } catch (err) {
        tryPlayMain();
      }
    }

    // When preroll ends, switch to main
    const handleEnded = () => {
      if (isPreroll && videoRef.current) {
        setIsPreroll(false);
        videoRef.current.src = originalSrcRef.current || src;
        // Restore user mute preference for main video
        videoRef.current.muted = isMuted;
        videoRef.current.load();
        videoRef.current.play().catch(() => {});
      }
    };

    video.addEventListener('ended', handleEnded);

    return () => {
      video.removeEventListener('play', handlePlay);
      video.removeEventListener('pause', handlePause);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('error', handleError);
      video.removeEventListener('ended', handleEnded);
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [autoPlay, isPreroll, src]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (videoRef.current.paused) {
        if (!videoRef.current.src || videoRef.current.src.length === 0) {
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
        src={src}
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
             <Pause size={64} color="white" className={styles.centerIcon} />
          ) : (
             <Play size={64} color="white" className={styles.centerIcon} fill="white" />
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
                <Maximize size={24} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ModernPlayer;
