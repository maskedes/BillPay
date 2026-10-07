"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import { useTheme } from '@/components/theme/ThemeProvider';
import { 
  ChevronRight, MonitorPlay, User
} from 'lucide-react';
import Link from 'next/link';
import styles from './Settings.module.css';
import { useRouter } from 'next/navigation';
import {
  getPreferredQuality,
  setPreferredQuality,
  VIDEO_QUALITY_OPTIONS,
  VideoQuality,
} from '@/lib/playbackQuality';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [videoPreviews, setVideoPreviews] = useState(true);
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('auto');

  useEffect(() => {
    const savedPreviews = localStorage.getItem('video-previews') !== 'false';
    setVideoPreviews(savedPreviews);
    setVideoQuality(getPreferredQuality());
    setLoading(false);
  }, []);

  // Save video preview preference on change
  useEffect(() => {
    if (!loading) {
      localStorage.setItem('video-previews', String(videoPreviews));
      window.dispatchEvent(new CustomEvent('video-previews-changed', { detail: videoPreviews }));
    }
  }, [videoPreviews, loading]);

  const handleQualityChange = (quality: VideoQuality) => {
    setVideoQuality(quality);
    setPreferredQuality(quality);
  };

  if (loading) return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.loadingState}>Loading your settings...</div>
    </div>
  );

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.main}>
        <div className={styles.container}>
          <div className={styles.header}>
            <h1>Account Settings</h1>
            <p>Manage your account, preferences, and privacy settings.</p>
          </div>

          <div className={styles.sections}>
            {/* Appearance Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 1 8 0a8 8 0 0 1 0 16M1 8a7 7 0 0 0 7 7 3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 1 0-7 7 7 0 0 0-7 7"/></svg>
                <h2>Appearance</h2>
              </div>
              
              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Application Theme</h3>
                  <p>Switch between light and dark mode.</p>
                </div>
                <div className={styles.control}>
                  <div className={styles.themeOptionsGrid}>
                    <button 
                      className={`${styles.themeOption} ${theme === 'light' ? styles.themeActive : ''}`}
                      onClick={() => theme !== 'light' && toggleTheme()}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="M12 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M8 0a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-1 0v-2A.5.5 0 0 1 8 0m0 13a.5.5 0 0 1 .5.5v2a.5.5 0 0 1-1 0v-2A.5.5 0 0 1 8 13m8-5a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1 0-1h2a.5.5 0 0 1 .5.5M3 8a.5.5 0 0 1-.5.5h-2a.5.5 0 0 1 0-1h2A.5.5 0 0 1 3 8m10.657-5.657a.5.5 0 0 1 0 .707l-1.414 1.415a.5.5 0 1 1-.707-.708l1.414-1.414a.5.5 0 0 1 .707 0m-9.193 9.193a.5.5 0 0 1 0 .707L3.05 13.657a.5.5 0 0 1-.707-.707l1.414-1.414a.5.5 0 0 1 .707 0m9.193 2.121a.5.5 0 0 1-.707 0l-1.414-1.414a.5.5 0 0 1 .707-.707l1.414 1.414a.5.5 0 0 1 0 .707M4.464 4.465a.5.5 0 0 1-.707 0L2.343 3.05a.5.5 0 1 1 .707-.707l1.414 1.414a.5.5 0 0 1 0 .708"/></svg> Light
                    </button>
                    <button 
                      className={`${styles.themeOption} ${theme === 'dark' ? styles.themeActive : ''}`}
                      onClick={() => theme !== 'dark' && toggleTheme()}
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="M6 .278a.77.77 0 0 1 .08.858 7.2 7.2 0 0 0-.878 3.46c0 4.021 3.278 7.277 7.318 7.277q.792-.001 1.533-.16a.79.79 0 0 1 .81.316.73.73 0 0 1-.031.893A8.35 8.35 0 0 1 8.344 16C3.734 16 0 12.286 0 7.71 0 4.266 2.114 1.312 5.124.06A.75.75 0 0 1 6 .278"/></svg> Dark
                    </button>
                  </div>
                </div>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Hover Video Previews</h3>
                  <p>Animate thumbnails when you hover over them.</p>
                </div>
                <label className={styles.switch}>
                  <input 
                    type="checkbox" 
                    checked={videoPreviews} 
                    onChange={(e) => setVideoPreviews(e.target.checked)} 
                    aria-label="Toggle hover video previews"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>
            </section>

            {/* Playback Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <MonitorPlay size={20} />
                <h2>Playback</h2>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Video Quality</h3>
                  <p>Preferred playback quality for videos and streams. Auto adjusts to your connection.</p>
                </div>
                <div className={styles.control}>
                  <div className={styles.themeOptionsGrid} role="radiogroup" aria-label="Video quality">
                    {VIDEO_QUALITY_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        role="radio"
                        aria-checked={videoQuality === option.value}
                        title={option.hint}
                        className={`${styles.themeOption} ${videoQuality === option.value ? styles.themeActive : ''}`}
                        onClick={() => handleQualityChange(option.value)}
                      >
                        {option.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* Account Management Link */}
            <section className={styles.section}>
              <button onClick={() => router.replace('/account')} className={styles.accountLink}>
                <div className={styles.accountLinkContent}>
                  <div className={styles.sectionHeader}>
                    <User size={20} />
                    <h2>Manage Account</h2>
                  </div>
                  <div className={styles.row} style={{ border: 'none', padding: '8px 0 0' }}>
                    <div className={styles.info}>
                      <p>View account details, manage your data, or delete your account.</p>
                    </div>
                    <ChevronRight size={20} className={styles.chevron} />
                  </div>
                </div>
              </button>
            </section>
          </div>

        </div>
      </div>
    </div>
  );
}
