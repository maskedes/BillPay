"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import { 
  Trash2, ArrowLeft, Globe, 
  CheckCircle, Eye, Crown,
  History, X, Plus,
  Lock, ChevronRight, Folder
} from 'lucide-react';
import styles from './Account.module.css';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { countries } from '@/lib/countries';

const languageList = [
  { code: 'en', name: 'English' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
  { code: 'it', name: 'Italiano' },
  { code: 'pt', name: 'Português' },
  { code: 'ja', name: '日本語' },
  { code: 'zh', name: '中文' },
];

type Tab = 'overview' | 'history' | 'liked' | 'bookmarks' | 'playlists';

interface VideoRow {
  id: string;
  caption: string;
  thumbnail_url: string;
  video_url: string;
  duration: number;
  likes_count: number;
  comments_count: number;
  views_count: number;
  created_at: string;
  type: string;
}

interface PlaylistRow {
  id: string;
  name: string;
  description: string;
  item_count: number;
  cover_url: string;
  created_at: string;
}

export default function AccountManagePage() {
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();

  // Tabs
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  // Membership
  const [isPremium, setIsPremium] = useState(false);
  const [premiumExpires, setPremiumExpires] = useState<string | null>(null);

  // Age Verification
  const [ageVerified, setAgeVerified] = useState(false);
  const [showAgeModal, setShowAgeModal] = useState(false);

  // Watch History
  const [watchHistory, setWatchHistory] = useState<VideoRow[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Liked Videos
  const [likedVideos, setLikedVideos] = useState<VideoRow[]>([]);
  const [likedLoading, setLikedLoading] = useState(false);

  // Bookmarks
  const [bookmarks, setBookmarks] = useState<VideoRow[]>([]);
  const [bookmarksLoading, setBookmarksLoading] = useState(false);

  // Playlists
  const [playlists, setPlaylists] = useState<PlaylistRow[]>([]);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');

  // General & Region
  const [selectedLang, setSelectedLang] = useState('en');
  const [countryCode, setCountryCode] = useState('');
  const [countryName, setCountryName] = useState('');
  const [countryDropdownOpen, setCountryDropdownOpen] = useState(false);
  const countryRef = useRef<HTMLDivElement>(null);

  // Security & Phone
  const [phoneNumber, setPhoneNumber] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  // Privacy
  const [viewedIcon, setViewedIcon] = useState(true);
  const [notifications, setNotifications] = useState(true);

  const getFlagUrl = (code: string) => {
    if (!code) return '';
    return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
  };

  const formatDuration = (sec: number) => {
    if (!sec) return '0:00';
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatTimeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return new Date(date).toLocaleDateString();
  };

  useEffect(() => {
    const init = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      setUser(authUser);

      // Load saved preferences
      const savedViewed = localStorage.getItem('viewed-icon') !== 'false';
      const savedNotifications = localStorage.getItem('notifications-enabled') !== 'false';
      const savedLang = localStorage.getItem('user-lang') || 'en';
      setViewedIcon(savedViewed);
      setNotifications(savedNotifications);
      setSelectedLang(savedLang);

      // Load profile settings
      if (authUser) {
        const { data, error } = await supabase
          .from('profiles')
          .select('country_code, country_name, verified_phone, is_premium, premium_expires_at, age_verified')
          .eq('id', authUser.id)
          .single();

        if (!error && data) {
          setCountryCode(data.country_code || '');
          setCountryName(data.country_name || '');
          setPhoneNumber(data.verified_phone || authUser.phone || '');
          setIsPremium(data.is_premium || false);
          setPremiumExpires(data.premium_expires_at || null);
          setAgeVerified(data.age_verified || false);
        }
      }

      setLoading(false);
    };
    init();
  }, []);

  // Close country dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (countryRef.current && !countryRef.current.contains(e.target as Node)) {
        setCountryDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // ──── Data Fetchers ────

  const fetchWatchHistory = async () => {
    if (!user) return;
    setHistoryLoading(true);
    const { data } = await supabase
      .from('video_views')
      .select('videos(*)')
      .eq('viewer_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) {
      const vids = data.map((v: any) => v.videos).filter(Boolean) as VideoRow[];
      setWatchHistory(vids);
    }
    setHistoryLoading(false);
  };

  const fetchLikedVideos = async () => {
    if (!user) return;
    setLikedLoading(true);
    const { data } = await supabase
      .from('likes')
      .select('videos(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) {
      const vids = data.map((v: any) => v.videos).filter(Boolean) as VideoRow[];
      setLikedVideos(vids);
    }
    setLikedLoading(false);
  };

  const fetchBookmarks = async () => {
    if (!user) return;
    setBookmarksLoading(true);
    const { data, error } = await supabase
      .from('bookmarks')
      .select('videos(*)')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50);
    if (data) {
      const vids = data.map((v: any) => v.videos).filter(Boolean) as VideoRow[];
      setBookmarks(vids);
    }
    setBookmarksLoading(false);
  };

  const fetchPlaylists = async () => {
    if (!user) return;
    setPlaylistsLoading(true);
    const { data } = await supabase
      .from('playlists')
      .select('*')
      .eq('user_id', user.id)
      .order('updated_at', { ascending: false });
    if (data) setPlaylists(data as PlaylistRow[]);
    setPlaylistsLoading(false);
  };

  // Load data when tab changes
  useEffect(() => {
    if (activeTab === 'history') fetchWatchHistory();
    if (activeTab === 'liked') fetchLikedVideos();
    if (activeTab === 'bookmarks') fetchBookmarks();
    if (activeTab === 'playlists') fetchPlaylists();
  }, [activeTab, user]);

  // ──── Actions ────

  const removeBookmark = async (videoId: string) => {
    if (!user) return;
    await supabase.from('bookmarks').delete().eq('user_id', user.id).eq('video_id', videoId);
    setBookmarks(prev => prev.filter(v => v.id !== videoId));
  };

  const removeLike = async (videoId: string) => {
    if (!user) return;
    await supabase.from('likes').delete().eq('user_id', user.id).eq('video_id', videoId);
    setLikedVideos(prev => prev.filter(v => v.id !== videoId));
  };

  const createPlaylist = async () => {
    if (!user || !newPlaylistName.trim()) return;
    const { data } = await supabase
      .from('playlists')
      .insert({ user_id: user.id, name: newPlaylistName.trim(), description: newPlaylistDesc.trim() })
      .select()
      .single();
    if (data) {
      setPlaylists(prev => [data as PlaylistRow, ...prev]);
      setNewPlaylistName('');
      setNewPlaylistDesc('');
      setShowNewPlaylist(false);
    }
  };

  const deletePlaylist = async (playlistId: string) => {
    if (!user) return;
    await supabase.from('playlists').delete().eq('id', playlistId);
    setPlaylists(prev => prev.filter(p => p.id !== playlistId));
  };

  const confirmAgeVerification = async () => {
    if (!user) return;
    await supabase
      .from('profiles')
      .update({ age_verified: true, age_verified_at: new Date().toISOString() })
      .eq('id', user.id);
    setAgeVerified(true);
    setShowAgeModal(false);
    localStorage.setItem('age-verified', 'true');
  };

  // ──── Settings Handlers ────

  const sendVerification = async () => {
    if (!newPhone.startsWith('+')) {
      alert('Please enter phone number in E.164 format (+1234567890)');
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
        alert(data.error || 'Failed to send OTP');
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
        body: JSON.stringify({ phoneNumber: newPhone, code: otpCode })
      });
      const data = await res.json();
      if (data.success) {
        setIsVerifying(false);
        setPhoneNumber(newPhone);
        setNewPhone('');
        setOtpCode('');
        alert('Phone number verified and account updated!');
      } else {
        alert(data.message || 'Invalid OTP code');
      }
    } catch (err) {
       console.error(err);
    } finally {
      setOtpLoading(false);
    }
  };

  // Auto-save preferences
  useEffect(() => {
    if (loading) return;
    localStorage.setItem('viewed-icon', String(viewedIcon));
  }, [viewedIcon, loading]);

  useEffect(() => {
    if (loading) return;
    localStorage.setItem('notifications-enabled', String(notifications));
  }, [notifications, loading]);

  useEffect(() => {
    if (loading) return;
    localStorage.setItem('user-lang', selectedLang);
  }, [selectedLang, loading]);

  useEffect(() => {
    if (loading || !countryCode) return;
    const saveCountry = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (authUser) {
        await supabase
          .from('profiles')
          .update({ country_code: countryCode, country_name: countryName })
          .eq('id', authUser.id);
        localStorage.setItem('user-country', countryCode);
        window.dispatchEvent(new CustomEvent('countryChanged', { detail: { countryCode, countryName } }));
      }
    };
    saveCountry();
  }, [countryCode, countryName, loading]);

  const handleDeleteAccount = async () => {
    if (confirmText !== 'DELETE') return;
    setDeleting(true);
    try {
      const { error } = await supabase.rpc('delete_user');
      if (error) throw error;
      alert('Account deletion request submitted. You will be signed out.');
      await supabase.auth.signOut();
      router.push('/');
    } catch (err: any) {
      alert(err.message || 'Failed to delete account.');
    } finally {
      setDeleting(false);
    }
  };

  if (loading) return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.loadingState}>Loading...</div>
    </div>
  );

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.main}>
        <div className={styles.container}>
          <button onClick={() => router.replace('/settings')} className={styles.backLink}>
            <ArrowLeft size={18} /> Back to Settings
          </button>

          <div className={styles.header}>
            <h1>My Account</h1>
            <p>Manage your membership, content, and account settings.</p>
          </div>

          {/* ──── MEMBERSHIP TIER CARD ──── */}
          <div className={`${styles.tierCard} ${isPremium ? styles.tierCardPremium : ''}`}>
            <div className={styles.tierLeft}>
              <div className={`${styles.tierIcon} ${isPremium ? styles.tierIconPremium : ''}`}>
                {isPremium ? <Crown size={28} /> : <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" viewBox="0 0 24 24"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/></svg>}
              </div>
              <div>
                <h3 className={styles.tierName}>{isPremium ? 'Premium Member' : 'Free Account'}</h3>
                <p className={styles.tierDesc}>
                  {isPremium 
                    ? (premiumExpires ? `Renews ${new Date(premiumExpires).toLocaleDateString()}` : 'Unlimited access to all content')
                    : 'Upgrade for ad-free, full HD, downloads & exclusives'}
                </p>
              </div>
            </div>
            <Link href="/billing" className={`${styles.tierBtn} ${isPremium ? styles.tierBtnManage : ''}`}>
              {isPremium ? 'Manage Plan' : 'Go Premium'}
              <ChevronRight size={16} />
            </Link>
          </div>

          {/* ──── AGE VERIFICATION ──── */}
          {!ageVerified && (
            <div className={styles.ageVerifyBanner}>
              <div className={styles.ageVerifyContent}>
                <Lock size={20} />
                <div>
                  <strong>Age Verification Required</strong>
                  <p>Confirm you are 18+ to access all content.</p>
                </div>
              </div>
              <button className={styles.ageVerifyBtn} onClick={() => setShowAgeModal(true)}>
                Verify Age
              </button>
            </div>
          )}

          {/* ──── TAB NAVIGATION ──── */}
          <div className={styles.tabBar}>
            {[
              { key: 'overview' as Tab, label: 'Overview', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M5.072.56C6.157.265 7.31 0 8 0s1.843.265 2.928.56c1.11.3 2.229.655 2.887.87a1.54 1.54 0 0 1 1.044 1.262c.596 4.477-.787 7.795-2.465 9.99a11.8 11.8 0 0 1-2.517 2.453 7 7 0 0 1-1.048.625c-.28.132-.581.24-.829.24s-.548-.108-.829-.24a7 7 0 0 1-1.048-.625 11.8 11.8 0 0 1-2.517-2.453C1.928 10.487.545 7.169 1.141 2.692A1.54 1.54 0 0 1 2.185 1.43 63 63 0 0 1 5.072.56"/></svg> },
              { key: 'history' as Tab, label: 'History', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M6.5 0a.5.5 0 0 0 0 1H7v1.07A7.001 7.001 0 0 0 8 16a7 7 0 0 0 5.29-11.584l.013-.012.354-.354.353.354a.5.5 0 1 0 .707-.707l-1.414-1.415a.5.5 0 1 0-.707.707l.354.354-.354.354-.012.012A6.97 6.97 0 0 0 9 2.071V1h.5a.5.5 0 0 0 0-1zm2 5.6V9a.5.5 0 0 1-.5.5H4.5a.5.5 0 0 1 0-1h3V5.6a.5.5 0 1 1 1 0"/></svg> },
              { key: 'liked' as Tab, label: 'Liked', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M8 1.314C12.438-3.248 23.534 4.735 8 15-7.534 4.736 3.562-3.248 8 1.314"/></svg> },
              { key: 'bookmarks' as Tab, label: 'Saved', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M2 15.5V2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v13.5a.5.5 0 0 1-.74.439L8 13.069l-5.26 2.87A.5.5 0 0 1 2 15.5m6.5-11a.5.5 0 0 0-1 0V6H6a.5.5 0 0 0 0 1h1.5v1.5a.5.5 0 0 0 1 0V7H10a.5.5 0 0 0 0-1H8.5z"/></svg> },
              { key: 'playlists' as Tab, label: 'Playlists', icon: <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path d="M2.5 3.5a.5.5 0 0 1 0-1h11a.5.5 0 0 1 0 1zm2-2a.5.5 0 0 1 0-1h7a.5.5 0 0 1 0 1zM0 13a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 16 13V6a1.5 1.5 0 0 0-1.5-1.5h-13A1.5 1.5 0 0 0 0 6zm6.258-6.437a.5.5 0 0 1 .507.013l4 2.5a.5.5 0 0 1 0 .848l-4 2.5A.5.5 0 0 1 6 12V7a.5.5 0 0 1 .258-.437"/></svg> },
            ].map(tab => (
              <button
                key={tab.key}
                className={`${styles.tab} ${activeTab === tab.key ? styles.tabActive : ''}`}
                onClick={() => setActiveTab(tab.key)}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {/* ═══════ OVERVIEW TAB ═══════ */}
          {activeTab === 'overview' && (
            <div className={styles.sections}>
              {/* Account Details */}
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path d="M6 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6m-5 6s-1 0-1-1 1-4 6-4 6 3 6 4-1 1-1 1zM11 3.5a.5.5 0 0 1 .5-.5h4a.5.5 0 0 1 0 1h-4a.5.5 0 0 1-.5-.5m.5 2.5a.5.5 0 0 0 0 1h4a.5.5 0 0 0 0-1zm2 3a.5.5 0 0 0 0 1h2a.5.5 0 0 0 0-1zm0 3a.5.5 0 0 0 0 1h2a.5.5 0 0 0 0-1z"/></svg>
                  <h2>Account Details</h2>
                </div>
                <div className={styles.row}>
                  <div className={styles.info}>
                    <h3>Email</h3>
                    <p>{user?.email || 'Not available'}</p>
                  </div>
                </div>
                <div className={styles.row}>
                  <div className={styles.info}>
                    <h3>User ID</h3>
                    <p className={styles.mono}>{user?.id || 'Not available'}</p>
                  </div>
                </div>
                <div className={styles.row}>
                  <div className={styles.info}>
                    <h3>Last Sign In</h3>
                    <p>{user?.last_sign_in_at ? new Date(user.last_sign_in_at).toLocaleString() : 'Not available'}</p>
                  </div>
                </div>
              </section>

              {/* General & Region */}
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <Globe size={20} />
                  <h2>General &amp; Region</h2>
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
                    {languageList.map(lang => (
                      <option key={lang.code} value={lang.code}>{lang.name}</option>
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
                  <div className={styles.customSelectWrapper} ref={countryRef}>
                    <button
                      className={`${styles.customSelectTrigger} ${countryDropdownOpen ? styles.customSelectTriggerOpen : ''}`}
                      onClick={() => setCountryDropdownOpen(!countryDropdownOpen)}
                      title="Select your country"
                      aria-label="Select your country"
                    >
                      {countryCode ? (
                        <><img src={getFlagUrl(countryCode)} alt="" className={styles.flagImg} /> {countries.find(c => c.code === countryCode)?.name || 'Select country...'}</>
                      ) : (
                        'Select country...'
                      )}
                    </button>
                    {countryDropdownOpen && (
                      <div className={styles.customSelectDropdown}>
                        {countries.sort((a,b) => a.name.localeCompare(b.name)).map(c => (
                          <div
                            key={c.code}
                            className={`${styles.customSelectOption} ${countryCode === c.code ? styles.customSelectOptionSelected : ''}`}
                            onClick={() => {
                              setCountryCode(c.code);
                              setCountryName(c.name);
                              setCountryDropdownOpen(false);
                            }}
                          >
                            <img src={getFlagUrl(c.code)} alt="" className={styles.flagImg} />
                            {c.name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Security & Phone */}
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M8 0c-.69 0-1.843.265-2.928.56-1.11.3-2.229.655-2.887.87a1.54 1.54 0 0 0-1.044 1.262c-.596 4.477.787 7.795 2.465 9.99a11.8 11.8 0 0 0 2.517 2.453c.386.273.744.482 1.048.625.28.132.581.24.829.24s.548-.108.829-.24a7 7 0 0 0 1.048-.625 11.8 11.8 0 0 0 2.517-2.453c1.678-2.195 3.061-5.513 2.465-9.99a1.54 1.54 0 0 0-1.044-1.263 63 63 0 0 0-2.887-.87C9.843.266 8.69 0 8 0m0 5a1.5 1.5 0 0 1 .5 2.915l.385 1.99a.5.5 0 0 1-.491.595h-.788a.5.5 0 0 1-.49-.595l.384-1.99A1.5 1.5 0 0 1 8 5"/></svg>
                  <h2>Security &amp; Phone</h2>
                </div>
                <div className={styles.row}>
                  <div className={styles.info}>
                    <h3>Phone Verification</h3>
                    <p>{phoneNumber ? `Verified: ${phoneNumber}` : 'Secure your account with a phone number.'}</p>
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
                          {otpLoading ? '...' : 'Update'}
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
                          {otpLoading ? '...' : 'Verify'}
                        </button>
                      </div>
                    )}
                    {isVerifying && <button className={styles.cancelBtn} onClick={() => setIsVerifying(false)}>Cancel</button>}
                  </div>
                </div>
              </section>

              {/* Privacy */}
              <section className={styles.section}>
                <div className={styles.sectionHeader}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="m4.736 1.968-.892 3.269-.014.058C2.113 5.568 1 6.006 1 6.5 1 7.328 4.134 8 8 8s7-.672 7-1.5c0-.494-1.113-.932-2.83-1.205l-.014-.058-.892-3.27c-.146-.533-.698-.849-1.239-.734C9.411 1.363 8.62 1.5 8 1.5s-1.411-.136-2.025-.267c-.541-.115-1.093.2-1.239.735m.015 3.867a.25.25 0 0 1 .274-.224c.9.092 1.91.143 2.975.143a30 30 0 0 0 2.975-.143.25.25 0 0 1 .05.498c-.918.093-1.944.145-3.025.145s-2.107-.052-3.025-.145a.25.25 0 0 1-.224-.274M3.5 10h2a.5.5 0 0 1 .5.5v1a1.5 1.5 0 0 1-3 0v-1a.5.5 0 0 1 .5-.5m-1.5.5q.001-.264.085-.5H2a.5.5 0 0 1 0-1h3.5a1.5 1.5 0 0 1 1.488 1.312 3.5 3.5 0 0 1 2.024 0A1.5 1.5 0 0 1 10.5 9H14a.5.5 0 0 1 0 1h-.085q.084.236.085.5v1a2.5 2.5 0 0 1-5 0v-.14l-.21-.07a2.5 2.5 0 0 0-1.58 0l-.21.07v.14a2.5 2.5 0 0 1-5 0zm8.5-.5h2a.5.5 0 0 1 .5.5v1a1.5 1.5 0 0 1-3 0v-1a.5.5 0 0 1 .5-.5"/></svg>
                  <h2>Privacy</h2>
                </div>
                <div className={styles.row}>
                  <div className={styles.info}>
                    <h3>&quot;Viewed&quot; Content Icons</h3>
                    <p>Display a checkmark on videos you&apos;ve already watched.</p>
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
                   <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16m.93-9.412-1 4.705c-.07.34.029.533.304.533.194 0 .487-.07.686-.246l-.088.416c-.287.346-.92.598-1.465.598-.703 0-1.002-.422-.808-1.319l.738-3.468c.064-.293.006-.399-.287-.47l-.451-.081.082-.381 2.29-.287zM8 5.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2"/></svg>
                   <p>Rating: <strong>RTA (Restricted to Adults)</strong>. Access can be managed via common parental control tools.</p>
                </div>
              </section>

              {/* Delete Account */}
              <section className={`${styles.section} ${styles.dangerZone}`}>
                <div className={styles.sectionHeader}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16"><path d="M2.5 1a1 1 0 0 0-1 1v1a1 1 0 0 0 1 1H3v9a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2V4h.5a1 1 0 0 0 1-1V2a1 1 0 0 0-1-1H10a1 1 0 0 0-1-1H7a1 1 0 0 0-1 1zm3 4a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-1 0v-7a.5.5 0 0 1 .5-.5M8 5a.5.5 0 0 1 .5.5v7a.5.5 0 0 1-1 0v-7A.5.5 0 0 1 8 5m3 .5v7a.5.5 0 0 1-1 0v-7a.5.5 0 0 1 1 0"/></svg>
                  <h2>Delete Account</h2>
                </div>
                <div className={styles.warningBox}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16"><path d="M8.982 1.566a1.13 1.13 0 0 0-1.96 0L.165 13.233c-.457.778.091 1.767.98 1.767h13.713c.889 0 1.438-.99.98-1.767zM8 5c.535 0 .954.462.9.995l-.35 3.507a.552.552 0 0 1-1.1 0L7.1 5.995A.905.905 0 0 1 8 5m.002 6a1 1 0 1 1 0 2 1 1 0 0 1 0-2"/></svg>
                  <p>This action is <strong>permanent and irreversible</strong>. All your data, videos, and content will be deleted.</p>
                </div>
                <div className={styles.row}>
                  <div className={styles.info}>
                    <h3>Permanently delete your account</h3>
                    <p>Remove all associated data, profiles, and uploaded content.</p>
                  </div>
                </div>
                <div className={styles.deleteFlow}>
                  <p className={styles.deleteLabel}>Type <strong>DELETE</strong> to confirm:</p>
                  <div className={styles.deleteInputRow}>
                    <input
                      type="text"
                      className={styles.deleteInput}
                      placeholder='Type "DELETE" to confirm'
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      aria-label="Type DELETE to confirm account deletion"
                    />
                    <button
                      className={styles.deleteBtn}
                      onClick={handleDeleteAccount}
                      disabled={confirmText !== 'DELETE' || deleting}
                    >
                      {deleting ? 'Deleting...' : 'Delete My Account'}
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* ═══════ WATCH HISTORY TAB ═══════ */}
          {activeTab === 'history' && (
            <div className={styles.contentSection}>
              <div className={styles.contentHeader}>
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16"><path d="M6.5 0a.5.5 0 0 0 0 1H7v1.07A7.001 7.001 0 0 0 8 16a7 7 0 0 0 5.29-11.584l.013-.012.354-.354.353.354a.5.5 0 1 0 .707-.707l-1.414-1.415a.5.5 0 1 0-.707.707l.354.354-.354.354-.012.012A6.97 6.97 0 0 0 9 2.071V1h.5a.5.5 0 0 0 0-1zm2 5.6V9a.5.5 0 0 1-.5.5H4.5a.5.5 0 0 1 0-1h3V5.6a.5.5 0 1 1 1 0"/></svg>
                <div>
                  <h2>Watch History</h2>
                  <p>Videos you&apos;ve recently watched</p>
                </div>
              </div>
              {historyLoading ? (
                <div className={styles.emptyState}>Loading history...</div>
              ) : watchHistory.length === 0 ? (
                <div className={styles.emptyState}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" viewBox="0 0 16 16"><path d="M6.5 0a.5.5 0 0 0 0 1H7v1.07A7.001 7.001 0 0 0 8 16a7 7 0 0 0 5.29-11.584l.013-.012.354-.354.353.354a.5.5 0 1 0 .707-.707l-1.414-1.415a.5.5 0 1 0-.707.707l.354.354-.354.354-.012.012A6.97 6.97 0 0 0 9 2.071V1h.5a.5.5 0 0 0 0-1zm2 5.6V9a.5.5 0 0 1-.5.5H4.5a.5.5 0 0 1 0-1h3V5.6a.5.5 0 1 1 1 0"/></svg>
                  <h3>No watch history yet</h3>
                  <p>Videos you watch will appear here.</p>
                </div>
              ) : (
                <div className={styles.videoGrid}>
                  {watchHistory.map(video => (
                    <Link key={video.id} href={`/video/${video.id}`} className={styles.videoCard}>
                      <div className={styles.videoThumb}>
                        <img src={video.thumbnail_url || ''} alt={video.caption || 'Video'} />
                        <span className={styles.videoDuration}>{formatDuration(video.duration)}</span>
                      </div>
                      <div className={styles.videoMeta}>
                        <h4 title={video.caption || 'Untitled'}>{video.caption || 'Untitled'}</h4>
                        <p>{video.views_count || 0} views · {formatTimeAgo(video.created_at)}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══════ LIKED VIDEOS TAB ═══════ */}
          {activeTab === 'liked' && (
            <div className={styles.contentSection}>
              <div className={styles.contentHeader}>
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M8 1.314C12.438-3.248 23.534 4.735 8 15-7.534 4.736 3.562-3.248 8 1.314"/></svg>
                <div>
                  <h2>Liked Videos</h2>
                  <p>Videos you&apos;ve liked</p>
                </div>
              </div>
              {likedLoading ? (
                <div className={styles.emptyState}>Loading liked videos...</div>
              ) : likedVideos.length === 0 ? (
                <div className={styles.emptyState}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M8 1.314C12.438-3.248 23.534 4.735 8 15-7.534 4.736 3.562-3.248 8 1.314"/></svg>
                  <h3>No liked videos yet</h3>
                  <p>Videos you like will appear here.</p>
                </div>
              ) : (
                <div className={styles.videoGrid}>
                  {likedVideos.map(video => (
                    <div key={video.id} className={styles.videoCardWrap}>
                      <Link href={`/video/${video.id}`} className={styles.videoCard}>
                        <div className={styles.videoThumb}>
                          <img src={video.thumbnail_url || ''} alt={video.caption || 'Video'} />
                          <span className={styles.videoDuration}>{formatDuration(video.duration)}</span>
                        </div>
                        <div className={styles.videoMeta}>
                          <h4 title={video.caption || 'Untitled'}>{video.caption || 'Untitled'}</h4>
                          <p>{video.likes_count || 0} likes · {formatTimeAgo(video.created_at)}</p>
                        </div>
                      </Link>
                      <button 
                        className={styles.removeBtn} 
                        onClick={(e) => { e.preventDefault(); removeLike(video.id); }}
                        title="Remove like"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══════ BOOKMARKS TAB ═══════ */}
          {activeTab === 'bookmarks' && (
            <div className={styles.contentSection}>
              <div className={styles.contentHeader}>
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M2 15.5V2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v13.5a.5.5 0 0 1-.74.439L8 13.069l-5.26 2.87A.5.5 0 0 1 2 15.5m6.5-11a.5.5 0 0 0-1 0V6H6a.5.5 0 0 0 0 1h1.5v1.5a.5.5 0 0 0 1 0V7H10a.5.5 0 0 0 0-1H8.5z"/></svg>
                <div>
                  <h2>Saved Videos</h2>
                  <p>Videos you&apos;ve bookmarked for later</p>
                </div>
              </div>
              {bookmarksLoading ? (
                <div className={styles.emptyState}>Loading saved videos...</div>
              ) : bookmarks.length === 0 ? (
                <div className={styles.emptyState}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M2 15.5V2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v13.5a.5.5 0 0 1-.74.439L8 13.069l-5.26 2.87A.5.5 0 0 1 2 15.5m6.5-11a.5.5 0 0 0-1 0V6H6a.5.5 0 0 0 0 1h1.5v1.5a.5.5 0 0 0 1 0V7H10a.5.5 0 0 0 0-1H8.5z"/></svg>
                  <h3>No saved videos yet</h3>
                  <p>Bookmark videos to watch later.</p>
                </div>
              ) : (
                <div className={styles.videoGrid}>
                  {bookmarks.map(video => (
                    <div key={video.id} className={styles.videoCardWrap}>
                      <Link href={`/video/${video.id}`} className={styles.videoCard}>
                        <div className={styles.videoThumb}>
                          <img src={video.thumbnail_url || ''} alt={video.caption || 'Video'} />
                          <span className={styles.videoDuration}>{formatDuration(video.duration)}</span>
                        </div>
                        <div className={styles.videoMeta}>
                          <h4 title={video.caption || 'Untitled'}>{video.caption || 'Untitled'}</h4>
                          <p>{video.views_count || 0} views · {formatTimeAgo(video.created_at)}</p>
                        </div>
                      </Link>
                      <button 
                        className={styles.removeBtn} 
                        onClick={(e) => { e.preventDefault(); removeBookmark(video.id); }}
                        title="Remove bookmark"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══════ PLAYLISTS TAB ═══════ */}
          {activeTab === 'playlists' && (
            <div className={styles.contentSection}>
              <div className={styles.contentHeader}>
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16"><path d="M2.5 3.5a.5.5 0 0 1 0-1h11a.5.5 0 0 1 0 1zm2-2a.5.5 0 0 1 0-1h7a.5.5 0 0 1 0 1zM0 13a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 16 13V6a1.5 1.5 0 0 0-1.5-1.5h-13A1.5 1.5 0 0 0 0 6zm6.258-6.437a.5.5 0 0 1 .507.013l4 2.5a.5.5 0 0 1 0 .848l-4 2.5A.5.5 0 0 1 6 12V7a.5.5 0 0 1 .258-.437"/></svg>
                <div>
                  <h2>My Playlists</h2>
                  <p>Organize your favorite videos</p>
                </div>
                <button className={styles.createBtn} onClick={() => setShowNewPlaylist(!showNewPlaylist)}>
                  <Plus size={16} /> New Playlist
                </button>
              </div>

              {showNewPlaylist && (
                <div className={styles.newPlaylistForm}>
                  <input
                    type="text"
                    placeholder="Playlist name"
                    className={styles.playlistInput}
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                  />
                  <input
                    type="text"
                    placeholder="Description (optional)"
                    className={styles.playlistInput}
                    value={newPlaylistDesc}
                    onChange={(e) => setNewPlaylistDesc(e.target.value)}
                  />
                  <div className={styles.playlistFormActions}>
                    <button className={styles.cancelBtn} onClick={() => setShowNewPlaylist(false)}>Cancel</button>
                    <button 
                      className={styles.createBtn} 
                      onClick={createPlaylist}
                      disabled={!newPlaylistName.trim()}
                    >
                      Create
                    </button>
                  </div>
                </div>
              )}

              {playlistsLoading ? (
                <div className={styles.emptyState}>Loading playlists...</div>
              ) : playlists.length === 0 ? (
                <div className={styles.emptyState}>
                  <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" fill="currentColor" viewBox="0 0 16 16"><path d="M2.5 3.5a.5.5 0 0 1 0-1h11a.5.5 0 0 1 0 1zm2-2a.5.5 0 0 1 0-1h7a.5.5 0 0 1 0 1zM0 13a1.5 1.5 0 0 0 1.5 1.5h13A1.5 1.5 0 0 0 16 13V6a1.5 1.5 0 0 0-1.5-1.5h-13A1.5 1.5 0 0 0 0 6zm6.258-6.437a.5.5 0 0 1 .507.013l4 2.5a.5.5 0 0 1 0 .848l-4 2.5A.5.5 0 0 1 6 12V7a.5.5 0 0 1 .258-.437"/></svg>
                  <h3>No playlists yet</h3>
                  <p>Create a playlist to organize your videos.</p>
                </div>
              ) : (
                <div className={styles.playlistGrid}>
                  {playlists.map(pl => (
                    <div key={pl.id} className={styles.playlistCard}>
                      <div className={styles.playlistThumb}>
                        <Folder size={32} />
                      </div>
                      <div className={styles.playlistInfo}>
                        <h4>{pl.name}</h4>
                        <p>{pl.item_count || 0} videos · {formatTimeAgo(pl.created_at)}</p>
                        {pl.description && <p className={styles.playlistDesc}>{pl.description}</p>}
                      </div>
                      <button 
                        className={styles.removeBtn}
                        onClick={() => deletePlaylist(pl.id)}
                        title="Delete playlist"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </div>

      {/* ──── AGE VERIFICATION MODAL ──── */}
      {showAgeModal && (
        <div className={styles.modalOverlay} onClick={() => setShowAgeModal(false)}>
          <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalIcon}>
              <Lock size={36} />
            </div>
            <h2>Age Verification</h2>
            <p>By clicking &quot;I am 18+&quot; you confirm that you are at least 18 years of age and wish to access age-restricted content.</p>
            <p className={styles.modalDisclaimer}>This site contains adult content. All performers are verified to be 18+ at time of recording.</p>
            <div className={styles.modalActions}>
              <button className={styles.cancelBtn} onClick={() => setShowAgeModal(false)}>Cancel</button>
              <button className={styles.ageConfirmBtn} onClick={confirmAgeVerification}>
                <Eye size={18} /> I am 18+
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
