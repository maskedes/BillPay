"use client";
import React, { useState, useEffect } from 'react';
import { X, Globe, Moon, Sun, Monitor, CheckCircle2, Play, Eye, Shield, Languages } from 'lucide-react';
import styles from './SettingsModal.module.css';
import { useTheme } from '@/components/theme/ThemeProvider';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const languages = [
  { code: 'en', name: 'English', flag: '🇺🇸' },
  { code: 'es', name: 'Español', flag: '🇪🇸' },
  { code: 'fr', name: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'Deutsch', flag: '🇩🇪' },
  { code: 'it', name: 'Italiano', flag: '🇮🇹' },
  { code: 'pt', name: 'Português', flag: '🇧🇷' },
  { code: 'ja', name: '日本語', flag: '🇯🇵' },
  { code: 'zh', name: '中文', flag: '🇨🇳' },
];

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { theme, toggleTheme } = useTheme();
  const [activeTab, setActiveTab] = useState<'general' | 'appearance' | 'privacy'>('general');
  const [videoPreviews, setVideoPreviews] = useState(true);
  const [viewedIcon, setViewedIcon] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [selectedLang, setSelectedLang] = useState('en');

  useEffect(() => {
    const savedPreviews = localStorage.getItem('video-previews') !== 'false';
    const savedViewed = localStorage.getItem('viewed-icon') !== 'false';
    const savedNotifications = localStorage.getItem('notifications-enabled') !== 'false';
    const savedLang = localStorage.getItem('user-lang') || 'en';
    setVideoPreviews(savedPreviews);
    setViewedIcon(savedViewed);
    setNotifications(savedNotifications);
    setSelectedLang(savedLang);
  }, []);

  const handleTogglePreviews = () => {
    const newVal = !videoPreviews;
    setVideoPreviews(newVal);
    localStorage.setItem('video-previews', String(newVal));
  };

  const handleToggleViewed = () => {
    const newVal = !viewedIcon;
    setViewedIcon(newVal);
    localStorage.setItem('viewed-icon', String(newVal));
  };

  const handleToggleNotifications = () => {
    const newVal = !notifications;
    setNotifications(newVal);
    localStorage.setItem('notifications-enabled', String(newVal));
  };

  const handleLangSelect = (code: string) => {
    setSelectedLang(code);
    localStorage.setItem('user-lang', code);
    // In a real app, this would trigger i18n change
  };

  if (!isOpen) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <Languages size={22} className={styles.headerIcon} />
            <h2>Settings & Preferences</h2>
          </div>
          <button className={styles.closeBtn} onClick={onClose} aria-label="Close">
            <X size={24} />
          </button>
        </div>

        <div className={styles.content}>
          <aside className={styles.sidebar}>
            <button 
              className={`${styles.sideItem} ${activeTab === 'general' ? styles.active : ''}`}
              onClick={() => setActiveTab('general')}
            >
              General
            </button>
            <button 
              className={`${styles.sideItem} ${activeTab === 'appearance' ? styles.active : ''}`}
              onClick={() => setActiveTab('appearance')}
            >
              Appearance
            </button>
            <button 
              className={`${styles.sideItem} ${activeTab === 'privacy' ? styles.active : ''}`}
              onClick={() => setActiveTab('privacy')}
            >
              Privacy & Content
            </button>
          </aside>

          <main className={styles.main}>
            {activeTab === 'general' && (
              <section className={styles.section}>
                <h3>Language Selection</h3>
                <div className={styles.langGrid}>
                  {languages.map((lang) => (
                    <button 
                      key={lang.code}
                      className={`${styles.langItem} ${selectedLang === lang.code ? styles.langActive : ''}`}
                      onClick={() => handleLangSelect(lang.code)}
                    >
                      <span className={styles.flag}>{lang.flag}</span>
                      <span className={styles.langName}>{lang.name}</span>
                      {selectedLang === lang.code && <CheckCircle2 size={14} className={styles.checkIcon} />}
                    </button>
                  ))}
                </div>

                <div className={styles.divider} />

                <h3>Platform Alerts</h3>
                <div className={styles.toggleRow}>
                  <div className={styles.toggleText}>
                    <h4>Enable Site Notifications</h4>
                    <p>Alerts for new uploads, likes, and account activity.</p>
                  </div>
                  <button 
                    className={`${styles.toggle} ${notifications ? styles.toggleOn : ''}`}
                    onClick={handleToggleNotifications}
                    aria-label={`Toggle Notifications: ${notifications ? 'On' : 'Off'}`}
                  >
                    <div className={styles.toggleThumb} />
                  </button>
                </div>
              </section>
            )}

            {activeTab === 'appearance' && (
              <section className={styles.section}>
                <h3>Theme Customization</h3>
                <div className={styles.themeOptions}>
                  <button 
                    className={`${styles.themeBtn} ${theme === 'light' ? styles.themeActive : ''}`} 
                    onClick={() => theme !== 'light' && toggleTheme()}
                  >
                    <Sun size={20} /> Light
                  </button>
                  <button 
                    className={`${styles.themeBtn} ${theme === 'dark' ? styles.themeActive : ''}`} 
                    onClick={() => theme !== 'dark' && toggleTheme()}
                  >
                    <Moon size={20} /> Dark
                  </button>
                  <button className={styles.themeBtn}>
                    <Monitor size={20} /> System
                  </button>
                </div>

                <div className={styles.divider} />

                <h3>Player Experience</h3>
                <div className={styles.toggleRow}>
                  <div className={styles.toggleText}>
                    <h4>Video Hover Previews</h4>
                    <p>Enable animated previews when hovering over thumbnails.</p>
                  </div>
                  <button 
                    className={`${styles.toggle} ${videoPreviews ? styles.toggleOn : ''}`}
                    onClick={handleTogglePreviews}
                    aria-label={`Toggle Video Previews: ${videoPreviews ? 'On' : 'Off'}`}
                  >
                    <div className={styles.toggleThumb} />
                  </button>
                </div>
              </section>
            )}

            {activeTab === 'privacy' && (
              <section className={styles.section}>
                <h3>Content Indicators</h3>
                <div className={styles.toggleRow}>
                  <div className={styles.toggleText}>
                    <h4>Visible "Viewed" Icon</h4>
                    <p>Show a checkmark on videos you have already watched.</p>
                  </div>
                  <button 
                    className={`${styles.toggle} ${viewedIcon ? styles.toggleOn : ''}`}
                    onClick={handleToggleViewed}
                    aria-label={`Toggle Viewed Icon: ${viewedIcon ? 'On' : 'Off'}`}
                  >
                    <div className={styles.toggleThumb} />
                  </button>
                </div>

                <div className={styles.divider} />

                <h3>Parental Control</h3>
                <div className={styles.infoBox}>
                  <Shield size={24} className={styles.infoIcon} />
                  <div>
                    <h4>RTA Label (Parental Control)</h4>
                    <p>This site is rated with the RTA label. You can easily block access using standard parental control software.</p>
                    <a href="https://www.rtalabel.org" target="_blank" rel="noopener noreferrer" className={styles.learnMore}>Learn how to block content</a>
                  </div>
                </div>
              </section>
            )}
          </main>
        </div>

        <div className={styles.footer}>
          <button className={styles.saveBtn} onClick={onClose}>Save & Close</button>
        </div>
      </div>
    </div>
  );
}
