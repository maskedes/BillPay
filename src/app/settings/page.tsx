"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import { useTheme } from '@/components/theme/ThemeProvider';
import { 
  Bell, Moon, Sun, Shield, Trash2, ChevronRight, Save, Globe, 
  Phone, CheckCircle, Monitor, Play, Eye, Languages, Info 
} from 'lucide-react';
import styles from './Settings.module.css';
import { useRouter } from 'next/navigation';
import { countries } from '@/lib/countries';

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

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [countryCode, setCountryCode] = useState('');
  const [countryName, setCountryName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpSuccess, setOtpSuccess] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

  // From Modal
  const [videoPreviews, setVideoPreviews] = useState(true);
  const [viewedIcon, setViewedIcon] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [selectedLang, setSelectedLang] = useState('en');

  const getFlagUrl = (code: string) => {
    if (!code) return '';
    return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
  };

  const getFlagEmoji = (code: string) => {
    if (!code) return '';
    const codePoints = code
      .toUpperCase()
      .split('')
      .map(char => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  };

  useEffect(() => {
    fetchSettings();
    
    // Load local preferences
    const savedPreviews = localStorage.getItem('video-previews') !== 'false';
    const savedViewed = localStorage.getItem('viewed-icon') !== 'false';
    const savedNotifications = localStorage.getItem('notifications-enabled') !== 'false';
    const savedLang = localStorage.getItem('user-lang') || 'en';
    setVideoPreviews(savedPreviews);
    setViewedIcon(savedViewed);
    setNotifications(savedNotifications);
    setSelectedLang(savedLang);
  }, []);

  const fetchSettings = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('country_code, country_name, verified_phone')
      .eq('id', user.id)
      .single();

    if (!error && data) {
      setCountryCode(data.country_code || '');
      setCountryName(data.country_name || '');
      setPhoneNumber(data.verified_phone || user.phone || '');
    }

    setLoading(false);
  };

  const sendVerification = async () => {
    if (!newPhone.startsWith('+')) {
      alert("Please enter phone number in E.164 format (+1234567890)");
      return;
    }
    setOtpLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/send-otp', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({ phoneNumber: newPhone })
      });
      const data = await res.json();
      if (data.success) {
        setIsVerifying(true);
      } else {
        alert(data.error || "Failed to send OTP");
      }
    } catch (err) {
      console.error(err);
    } finally {
      setOtpLoading(false);
    }
  };

  const confirmVerification = async () => {
    setOtpLoading(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const res = await fetch('/api/verify-otp', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${session?.access_token}`
        },
        body: JSON.stringify({ 
          phoneNumber: newPhone, 
          code: otpCode
        })
      });
      const data = await res.json();
      if (data.success) {
        setOtpSuccess(true);
        setIsVerifying(false);
        setPhoneNumber(newPhone);
        setNewPhone('');
        setOtpCode('');
        alert("Phone number verified and account updated!");
      } else {
        alert(data.message || "Invalid OTP code");
      }
    } catch (err) {
       console.error(err);
    } finally {
      setOtpLoading(false);
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    
    // Save preferences to local storage
    localStorage.setItem('video-previews', String(videoPreviews));
    localStorage.setItem('viewed-icon', String(viewedIcon));
    localStorage.setItem('notifications-enabled', String(notifications));
    localStorage.setItem('user-lang', selectedLang);

    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('profiles')
        .update({ 
          country_code: countryCode,
          country_name: countryName
        })
        .eq('id', user.id);
      
      localStorage.setItem('user-country', countryCode);
    }

    setSaving(false);
    alert("Settings saved successfully!");
  };

  const handleDeleteAccount = async () => {
    if (confirm("Are you ABSOLUTELY sure you want to delete your account? This cannot be undone.")) {
      const { error } = await supabase.rpc('delete_user');
      alert("Account deletion request submitted.");
      await supabase.auth.signOut();
      router.push('/');
    }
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
                <Moon size={20} />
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
                      <Sun size={18} /> Light
                    </button>
                    <button 
                      className={`${styles.themeOption} ${theme === 'dark' ? styles.themeActive : ''}`}
                      onClick={() => theme !== 'dark' && toggleTheme()}
                    >
                      <Moon size={18} /> Dark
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

            {/* General & Region */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <Globe size={20} />
                <h2>General & Region</h2>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Display Language</h3>
                  <p>Choose your preferred language for the interface.</p>
                </div>
                <select 
                  className={styles.selectInput}
                  value={selectedLang}
                  onChange={(e) => setSelectedLang(e.target.value)}
                  title="Select display language"
                  aria-label="Select display language"
                >
                  {languages.map(lang => (
                    <option key={lang.code} value={lang.code}>{lang.flag} {lang.name}</option>
                  ))}
                </select>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Location</h3>
                  <div className={styles.currentFlagContainer}>
                    <p>{countryName || 'Detecting...'}</p>
                    {countryCode && <img src={getFlagUrl(countryCode)} alt={countryCode} className={styles.settingsFlag} />}
                  </div>
                </div>
                <select 
                  className={styles.selectInput}
                  value={countryCode}
                  title="Select your country"
                  aria-label="Select your country"
                  onChange={(e) => {
                    const code = e.target.value;
                    const c = countries.find(x => x.code === code);
                    setCountryCode(code);
                    if (c) setCountryName(c.name);
                  }}
                >
                  <option value="">Select country...</option>
                  {countries.sort((a,b) => a.name.localeCompare(b.name)).map(c => (
                    <option key={c.code} value={c.code}>{getFlagEmoji(c.code)} {c.name}</option>
                  ))}
                </select>
              </div>
            </section>

            {/* Security Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <Shield size={20} />
                <h2>Security & Phone</h2>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Phone Verification</h3>
                  <p>{phoneNumber ? `Verified: ${phoneNumber}` : "Secure your account with a phone number."}</p>
                </div>
                {phoneNumber && (
                  <div className={styles.statusBadge}>
                    <CheckCircle size={14} /> <span>Verified</span>
                  </div>
                )}
              </div>

              <div className={styles.phoneControlRow}>
                <div className={styles.controlStack}>
                  {!isVerifying ? (
                    <div className={styles.inputWithBtn}>
                      <input 
                        type="tel" 
                        placeholder="+1234567890" 
                        className={styles.textInputFull}
                        value={newPhone}
                        onChange={(e) => setNewPhone(e.target.value)}
                        aria-label="Enter new phone number"
                      />
                      <button className={styles.otpBtn} onClick={sendVerification} disabled={otpLoading || !newPhone}>
                        {otpLoading ? "..." : "Update"}
                      </button>
                    </div>
                  ) : (
                    <div className={styles.inputWithBtn}>
                      <input 
                        type="text" 
                        placeholder="Verification Code" 
                        className={styles.textInputFull}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        aria-label="Enter verification code"
                      />
                      <button className={styles.otpBtn} onClick={confirmVerification} disabled={otpLoading || otpCode.length < 4}>
                        {otpLoading ? "..." : "Verify"}
                      </button>
                    </div>
                  )}
                  {isVerifying && <button className={styles.cancelBtn} onClick={() => setIsVerifying(false)}>Cancel</button>}
                </div>
              </div>
            </section>

            {/* Privacy Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <Eye size={20} />
                <h2>Privacy</h2>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>"Viewed" Content Icons</h3>
                  <p>Display a checkmark on videos you've already watched.</p>
                </div>
                <label className={styles.switch}>
                  <input 
                    type="checkbox" 
                    checked={viewedIcon} 
                    onChange={(e) => setViewedIcon(e.target.checked)} 
                    aria-label="Toggle viewed content icons"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Site Notifications</h3>
                  <p>Receive alerts for likes, comments, and uploads.</p>
                </div>
                <label className={styles.switch}>
                  <input 
                    type="checkbox" 
                    checked={notifications} 
                    onChange={(e) => setNotifications(e.target.checked)} 
                    aria-label="Toggle site notifications"
                  />
                  <span className={styles.slider}></span>
                </label>
              </div>

              <div className={styles.infoBox}>
                 <Info size={18} />
                 <p>Rating: <strong>RTA (Restricted to Adults)</strong>. Access can be managed via common parental control tools.</p>
              </div>
            </section>

            {/* Danger Zone */}
            <section className={`${styles.section} ${styles.dangerZone}`}>
              <div className={styles.sectionHeader}>
                <Trash2 size={20} />
                <h2>Danger Zone</h2>
              </div>
              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Delete Account</h3>
                  <p>Permanently remove your account and all associated data.</p>
                </div>
                <button className={styles.deleteBtn} onClick={handleDeleteAccount}>
                  Delete Account
                </button>
              </div>
            </section>
          </div>

          <div className={styles.footer}>
            <button className={styles.saveBtn} onClick={saveSettings} disabled={saving}>
              <Save size={18} /> {saving ? 'Saving...' : 'Save All Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
