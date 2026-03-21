"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import { useTheme } from '@/components/theme/ThemeProvider';
import { Bell, Moon, Sun, Shield, Trash2, ChevronRight, Save, Globe } from 'lucide-react';
import styles from './Settings.module.css';
import { useRouter } from 'next/navigation';
import { countries } from '@/lib/countries';


export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [notifEnabled, setNotifEnabled] = useState(true);
  const [countryCode, setCountryCode] = useState('');
  const [countryName, setCountryName] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const router = useRouter();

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
  }, []);

  const fetchSettings = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('profiles')
      .select('notification_enabled, country_code, country_name')
      .eq('id', user.id)
      .single();

    if (!error && data) {
      setNotifEnabled(data.notification_enabled);
      setCountryCode(data.country_code || '');
      setCountryName(data.country_name || '');
    }

    setLoading(false);
  };

  const saveSettings = async () => {
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      await supabase
        .from('profiles')
        .update({ 
          notification_enabled: notifEnabled,
          country_code: countryCode,
          country_name: countryName
        })
        .eq('id', user.id);
      
      localStorage.setItem('user-country', countryCode);
    }

    setSaving(false);
  };

  const handleDeleteAccount = async () => {
    if (confirm("Are you ABSOLUTELY sure you want to delete your account? This cannot be undone.")) {
      const { error } = await supabase.rpc('delete_user'); // Requires a postgres function or admin call
      // For simplicity in this demo, we'll just sign out and show a message
      alert("Account deletion request submitted. (Demo: RPC delete_user would handle production deletion)");
      await supabase.auth.signOut();
      router.push('/');
    }
  };

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.main}>
        <Sidebar aria-label="Main Sidebar" />
        <div className={styles.container}>
          <div className={styles.header}>
            <h1>Settings</h1>
            <p>Manage your account preferences and security.</p>
          </div>

          <div className={styles.sections}>
            {/* Notifications Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <Bell size={20} />
                <h2>Notifications</h2>
              </div>
              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Push Notifications</h3>
                  <p>Receive alerts for likes, views, and new followers.</p>
                </div>
                <div className={styles.control}>
                  <label className={styles.switch} htmlFor="notification-switch">
                    <input 
                      id="notification-switch"
                      type="checkbox" 
                      checked={notifEnabled} 
                      onChange={(e) => setNotifEnabled(e.target.checked)} 
                      aria-label="Toggle notifications"
                    />
                    <span className={styles.slider}></span>
                  </label>
                </div>
              </div>
            </section>

            {/* Region Section */}
            <section className={styles.section}>
              <div className={styles.sectionHeader}>
                <Globe size={20} />
                <h2>Region & Country</h2>
              </div>

              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Current Location</h3>
                  <div className={styles.currentFlagContainer}>
                    <p>Your detected or chosen country: {countryName}</p>
                    {countryCode && (
                       <img 
                         src={getFlagUrl(countryCode)} 
                         alt={countryCode} 
                         className={styles.settingsFlag}
                       />
                    )}
                  </div>
                </div>

                <div className={styles.control}>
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
                     <option value="">Select a country...</option>
                     {countries.sort((a,b) => a.name.localeCompare(b.name)).map(c => (
                       <option key={c.code} value={c.code}>
                         {getFlagEmoji(c.code)} {c.name}
                       </option>
                     ))}
                   </select>
                </div>
              </div>
            </section>


            {/* Account Danger Zone */}
            <section className={`${styles.section} ${styles.dangerZone}`}>
              <div className={styles.sectionHeader}>
                <Trash2 size={20} />
                <h2>Danger Zone</h2>
              </div>
              <div className={styles.row}>
                <div className={styles.info}>
                  <h3>Delete Account</h3>
                  <p>Permanently remove your account and all data.</p>
                </div>
                <button className={styles.deleteBtn} onClick={handleDeleteAccount}>
                  Delete Account
                </button>
              </div>
            </section>
          </div>

          <div className={styles.footer}>
            <button className={styles.saveBtn} onClick={saveSettings} disabled={saving}>
              <Save size={18} /> {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
