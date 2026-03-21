import { useState, useEffect, useCallback } from 'react'
import type { Session } from '@supabase/supabase-js'
import { CheckCircle2 } from 'lucide-react'
import { supabase } from './lib/supabase'
import './App.css'

interface PendingUpload {
  id: string;
  file: File;
  previewUrl: string;
  vtitle: string;
  vduration: string;
  vunit: string;
  vactors: string;
  vcategory: string;
  vtags: string;
  vsubtags: string;
  vcoplayer: string;
  progress: number;
  status: 'pending' | 'uploading' | 'completed' | 'error';
  targetStatus: 'published' | 'draft';
  thumbnailFile?: File | Blob;
  thumbnailPreview?: string;
  isPremium: boolean;
}

interface Video {
  id: string;
  user_id: string;
  caption: string;
  video_url: string;
  thumbnail_url: string;
  category: string;
  duration: number;
  duration_unit: string;
  actors: string;
  tags: string;
  subtags: string;
  coplayer: string;
  status: string;
  views_count: number;
  likes_count: number;
  comments_count: number;
  created_at: string;
  is_premium: boolean;
}

interface Profile {
  id: string;
  username: string | null;
  full_name: string | null;
  avatar_url: string | null;
  is_verified: boolean;
  follower_count: number;
  following_count: number;
  bio: string | null;
  is_premium: boolean;
  is_creator: boolean;
  registration_source: string | null;
  country_code?: string;
  country_name?: string;
}


interface Notification {
  id: string;
  user_id: string;
  actor_id: string;
  type: string;
  video_id: string | null;
  read: boolean;
  created_at: string;
  actor?: Profile;
  video?: Video;
}


export default function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [activeTab, setActiveTab] = useState('dashboard')
  const [videos, setVideos] = useState<Video[]>([])
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [showAccountPanel, setShowAccountPanel] = useState(false)
  const [profileData, setProfileData] = useState<Profile | null>(null)
  const [updatingProfile, setUpdatingProfile] = useState(false)
  const [showVideoLibrary, setShowVideoLibrary] = useState(false)
  const [videoNotifications, setVideoNotifications] = useState<Record<string, Notification[]>>({})
  const [expandedAnalytics, setExpandedAnalytics] = useState<string | null>(null)
  
  // Dashboard Notifications
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showNotificationsPanel, setShowNotificationsPanel] = useState(false)

  // Multiple Upload State
  const [pendingUploads, setPendingUploads] = useState<PendingUpload[]>([])
  const [isBulkUploading, setIsBulkUploading] = useState(false)

  // Management Details
  const [studioName, setStudioName] = useState('Lumina Studio')
  const [ownerName, setOwnerName] = useState('')
  const [countryCode, setCountryCode] = useState<string | null>(localStorage.getItem('user-country'))

  const getFlagUrl = (code: string) => {
    if (!code) return '';
    return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
  };

  const detectCountry = useCallback(async () => {
    if (localStorage.getItem('user-country')) return;
    try {
      const res = await fetch('https://ipwho.is/');
      const data = await res.json();
      if (data.country_code) {
        setCountryCode(data.country_code);
        localStorage.setItem('user-country', data.country_code);
        console.log("Country Detected (Dashboard):", data.country_code);
        if (session) {
          await supabase.from('profiles').update({ 
            country_code: data.country_code, 
            country_name: data.country_name 
          }).eq('id', session.user.id);
        }
      }
    } catch (e) {
      console.error("Detect failed", e);
    }
  }, [session]);


  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => setSession(session))
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  const fetchVideos = useCallback(async () => {
    if (!session) return;
    const { data, error } = await supabase
      .from('videos')
      .select('*')
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false });
      
    if (!error && data) {
      setVideos(data as Video[]);
      if (data.length > 0) {
        const videoIds = data.map((v: Video) => v.id);
        const { data: notifs } = await supabase
          .from('notifications')
          .select('*')
          .in('video_id', videoIds)
          .order('created_at', { ascending: false });
          
        if (notifs) {
          const grouped = (notifs as Notification[]).reduce((acc: Record<string, Notification[]>, n: Notification) => {
            if (n.video_id) {
              if (!acc[n.video_id]) acc[n.video_id] = [];
              acc[n.video_id].push(n);
            }
            return acc;
          }, {});
          setVideoNotifications(grouped);
        }
      }
    }
  }, [session]);

  const fetchProfile = useCallback(async () => {
    if (!session) return
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', session.user.id)
      .single()
    if (!error) {
        const profile = data as Profile;
        setProfileData(profile)
        if (profile.full_name) setStudioName(profile.full_name)
    } else if (error.code === 'PGRST116') {
        // Profile not found - might be a new user who bypassed main app
        setProfileData(null);
    }
  }, [session]);

  const fetchNotifications = useCallback(async () => {
    if (!session) return
    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        actor:profiles!actor_id (username, full_name, avatar_url),
        video:videos!video_id (caption, thumbnail_url)
      `)
      .eq('user_id', session.user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    
    if (error) {
      console.error("Notification Error:", error)
    } else if (data) {
      setNotifications(data as Notification[])
    }
  }, [session]);

  async function handleMarkAllRead() {
    if (!session) return
    const { error } = await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', session.user.id)
      .eq('read', false)
    
    if (!error) {
      setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    }
  }

  const formatNumber = (num: number) => {
    if (num >= 1000000) return (num / 1000000) % 1 === 0 ? (num / 1000000) + 'm' : (num / 1000000).toFixed(1) + 'm';
    if (num >= 1000) return (num / 1000) % 1 === 0 ? (num / 1000) + 'k' : (num / 1000).toFixed(1) + 'k';
    return num;
  };

  const formatTimeAgo = (date: Date) => {
    const diff = Date.now() - date.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d`;
    return date.toLocaleDateString();
  };

  useEffect(() => {
    if (session) {
        fetchVideos()
        fetchProfile()
        fetchNotifications()
        detectCountry()

        // Realtime Subscriptions
        const channel = supabase
          .channel('dashboard_updates')
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${session.user.id}` },
            () => {
              fetchNotifications();
              fetchVideos(); // Refresh stats when we get a notification
            }
          )
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'videos', filter: `user_id=eq.${session.user.id}` },
            () => fetchVideos() // Fast update for view/like/comment increments
          )
          .subscribe()

        return () => {
          supabase.removeChannel(channel);
        }
    }
  }, [session, fetchVideos, fetchProfile, fetchNotifications, detectCountry])

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) alert(error.message)
    setLoading(false)
  }

  async function handleDeleteVideo(videoId: string) {
    if (!session) return;
    const videoToDelete = videos.find(v => v.id === videoId);
    if (!videoToDelete) return;

    if (!window.confirm(`Are you sure you want to permanently delete "${videoToDelete.caption}"? This will also remove the file from storage.`)) return;
    
    try {
      // 1. Attempt to delete from R2 if we have a URL
      if (videoToDelete.video_url) {
        // Extract key: usually everything after the domain
        // Example: https://pub-...r2.dev/uploads/user-id/file.mp4 -> uploads/user-id/file.mp4
        const urlObj = new URL(videoToDelete.video_url);
        const key = urlObj.pathname.startsWith('/') ? urlObj.pathname.substring(1) : urlObj.pathname;
        
        if (key) {
          await supabase.functions.invoke('r2-manager', {
            body: { action: 'delete-file', key: key }
          });
        }
      }

      // 2. Delete database record
      const { error } = await supabase.from('videos').delete().eq('id', videoId);
      if (error) throw error;
      
      fetchVideos();
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      alert("Error deleting video: " + errorMessage);
    }
  }

  const formatDuration = (seconds: number) => {
    if (seconds < 60) return { val: Math.round(seconds).toString(), unit: 'sec' };
    if (seconds < 3600) return { val: Math.round(seconds / 60).toString(), unit: 'min' };
    return { val: (seconds / 3600).toFixed(1), unit: 'hr' };
  };

  // Convert UI duration+unit back to integer seconds for database
  const toSeconds = (val: string, unit: string): number | null => {
    const num = parseFloat(val);
    if (isNaN(num) || num <= 0) return null;
    if (unit === 'min') return Math.round(num * 60);
    if (unit === 'hr') return Math.round(num * 3600);
    return Math.round(num); // sec
  };

  const extractDuration = (file: File): Promise<{val: string, unit: string}> => {
    return new Promise((resolve) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.onloadedmetadata = () => {
        window.URL.revokeObjectURL(video.src);
        resolve(formatDuration(video.duration));
      };
      video.onerror = () => resolve({ val: '0', unit: 'min' });
      video.src = URL.createObjectURL(file);
    });
  };

  const captureFrame = (file: File | Blob, time = 1): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      video.src = URL.createObjectURL(file);
      video.onloadedmetadata = () => {
        video.currentTime = Math.min(time, video.duration);
      };
      video.onseeked = () => {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(video.src);
          if (blob) resolve(blob);
          else reject(new Error('Canvas to Blob failed'));
        }, 'image/jpeg', 0.8);
      };
      video.onerror = () => reject(new Error('Video load error'));
    });
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 4);
    if (files.length === 0) return;

    const newUploads: PendingUpload[] = await Promise.all(files.map(async (file) => {
      const { val, unit } = await extractDuration(file);
      let thumbBlob: Blob | undefined;
      let thumbUrl: string | undefined;
      try {
        thumbBlob = await captureFrame(file);
        thumbUrl = URL.createObjectURL(thumbBlob);
      } catch (e) { console.error("Thumb error", e); }

      return {
        id: Math.random().toString(36).substr(2, 9),
        file,
        previewUrl: URL.createObjectURL(file),
        vtitle: file.name.replace(/\.[^/.]+$/, ""),
        vduration: val,
        vunit: unit,
        vactors: '',
        vcategory: '',
        vtags: '',
        vsubtags: '',
        vcoplayer: '',
        progress: 0,
        status: 'pending',
        targetStatus: 'published',
        thumbnailFile: thumbBlob,
        thumbnailPreview: thumbUrl,
        isPremium: false
      };
    }));

    setPendingUploads(prev => [...prev, ...newUploads].slice(0, 4));
  };

  const handleCustomThumbnail = async (id: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPendingUploads(prev => prev.map(u => u.id === id ? { ...u, thumbnailFile: file, thumbnailPreview: url } : u));
  };

  const regenerateThumb = async (id: string) => {
    const upload = pendingUploads.find(u => u.id === id);
    if (!upload) return;
    try {
      const blob = await captureFrame(upload.file, Math.random() * 5); // Random frame for variety
      const url = URL.createObjectURL(blob);
      setPendingUploads(prev => prev.map(u => u.id === id ? { ...u, thumbnailFile: blob, thumbnailPreview: url } : u));
    } catch (e) { console.error(e); }
  };

  const updateUploadDetail = (id: string, field: keyof PendingUpload, value: string | boolean) => {
    setPendingUploads(prev => prev.map(u => u.id === id ? { ...u, [field]: value } : u));
  };


  const setTargetStatus = async (id: string, status: 'published' | 'draft') => {
    if (isBulkUploading) return;
    
    // Optimistically update UI
    setPendingUploads(prev => prev.map(u => u.id === id ? { ...u, targetStatus: status, status: 'uploading', progress: 10 } : u));
    
    // Find the fresh upload logic directly from state
    const uploadToProcess = pendingUploads.find(u => u.id === id);
    if (!uploadToProcess || uploadToProcess.status !== 'pending' && uploadToProcess.status !== 'error') return;

    // Use the explicit target status to avoid stale state bugs
    const safeUpload = { ...uploadToProcess, targetStatus: status };
    
    setIsBulkUploading(true);
    await processUpload(safeUpload);
    
    setIsBulkUploading(false);
    fetchVideos();
    
    setTimeout(() => {
        setPendingUploads(prev => {
            const completed = prev.filter(u => u.status === 'completed');
            completed.forEach(u => URL.revokeObjectURL(u.previewUrl));
            return prev.filter(u => u.status !== 'completed');
        });
    }, 3000);
  };

  async function processUpload(upload: PendingUpload) {
    try {
      setPendingUploads(prev => prev.map(u => u.id === upload.id ? { ...u, status: 'uploading', progress: 10 } : u));
      
      const { data: { session: freshSession } } = await supabase.auth.getSession();
      if (!freshSession) throw new Error('Not authenticated');

      const { data, error: fnError } = await supabase.functions.invoke('r2-manager', {
        body: { action: 'get-upload-url', fileName: upload.file.name, contentType: upload.file.type },
        headers: {
          Authorization: `Bearer ${freshSession.access_token}`
        }
      });
      if (fnError) throw fnError;
      
      const { signedUrl, publicUrl } = data as { signedUrl: string, publicUrl: string };
      setPendingUploads(prev => prev.map(u => u.id === upload.id ? { ...u, progress: 30 } : u));

      const uploadRes = await fetch(signedUrl, { method: 'PUT', body: upload.file, headers: { 'Content-Type': upload.file.type } });
      if (!uploadRes.ok) throw new Error('Upload failed');
      
      setPendingUploads(prev => prev.map(u => u.id === upload.id ? { ...u, progress: 60 } : u));

      // Handle Thumbnail Upload
      let finalThumbUrl = '';
      if (upload.thumbnailFile) {
        const { data: thumbData, error: thumbFnError } = await supabase.functions.invoke('r2-manager', {
          body: { 
            action: 'get-upload-url', 
            fileName: `thumb_${upload.id}.jpg`, 
            contentType: 'image/jpeg' 
          },
          headers: { Authorization: `Bearer ${freshSession.access_token}` }
        });
        
        if (!thumbFnError && thumbData) {
          const tRes = await fetch(thumbData.signedUrl, { method: 'PUT', body: upload.thumbnailFile, headers: { 'Content-Type': 'image/jpeg' } });
          if (tRes.ok) finalThumbUrl = thumbData.publicUrl;
        }
      }

      setPendingUploads(prev => prev.map(u => u.id === upload.id ? { ...u, progress: 90 } : u));

      const { error: dbError } = await supabase.from('videos').insert({
        user_id: freshSession.user.id,
        video_url: signedUrl ? publicUrl : '',
        thumbnail_url: finalThumbUrl,
        caption: upload.vtitle,
        duration: toSeconds(upload.vduration, upload.vunit),
        actors: upload.vactors,
        category: upload.vcategory,
        tags: upload.vtags,
        subtags: upload.vsubtags,
        coplayer: upload.vcoplayer,
        status: upload.targetStatus,
        is_premium: upload.isPremium
      });
      if (dbError) throw dbError;

      setPendingUploads(prev => prev.map(u => u.id === upload.id ? { ...u, status: 'completed', progress: 100 } : u));
    } catch (err: unknown) {
      console.error(err);
      setPendingUploads(prev => prev.map(u => u.id === upload.id ? { ...u, status: 'error' } : u));
    }
  }

  async function handleBulkUpload() {
    if (pendingUploads.length === 0 || !session || isBulkUploading) return;
    setIsBulkUploading(true);
    
    // Snapshot pending ones to avoid race conditions
    const toUpload = pendingUploads.filter(u => u.status === 'pending' || u.status === 'error');
    
    // Set them to uploading immediately in UI
    setPendingUploads(prev => prev.map(u => toUpload.some(tu => tu.id === u.id) ? { ...u, status: 'uploading', progress: 10 } : u));

    await Promise.all(toUpload.map(u => processUpload(u)));
    
    setIsBulkUploading(false);
    fetchVideos();
    
    setTimeout(() => {
        setPendingUploads(prev => {
            const completed = prev.filter(u => u.status === 'completed');
            completed.forEach(u => URL.revokeObjectURL(u.previewUrl));
            return prev.filter(u => u.status !== 'completed');
        });
    }, 3000);
  }

  async function handleProfileImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file || !session) return

    setUpdatingProfile(true)
    try {
      const { data: { session: freshSession } } = await supabase.auth.getSession();
      if (!freshSession) throw new Error('Not authenticated');

      const { data, error: fnError } = await supabase.functions.invoke('r2-manager', {
        body: { action: 'get-upload-url', fileName: file.name, contentType: file.type, bucketType: 'avatar' },
        headers: {
          Authorization: `Bearer ${freshSession.access_token}`
        }
      })
      if (fnError) throw fnError
      
      const { signedUrl, publicUrl } = data
      const uploadRes = await fetch(signedUrl, { method: 'PUT', body: file, headers: { 'Content-Type': file.type } })
      if (!uploadRes.ok) throw new Error('Avatar upload failed')

      const { error: dbError } = await supabase
        .from('profiles')
        .update({ avatar_url: publicUrl, full_name: studioName })
        .eq('id', session.user.id)
      
      if (dbError) throw dbError
      fetchProfile()
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setUpdatingProfile(false)
    }
  }

  if (!session) {
    return (
      <div className="login-screen">
        <div className="glass-card login-card text-center">
          <h1 className="mb-24">Lumina Studio</h1>
          <p className="mb-24 text-secondary">Sign in with your E-porns creator account</p>
          <form onSubmit={handleLogin}>
            <input type="email" placeholder="Email" className="input-field" value={email} onChange={e => setEmail(e.target.value)} required title="User Email" />
            <input type="password" placeholder="Password" className="input-field" value={password} onChange={e => setPassword(e.target.value)} required title="User Password" />
            <button className="btn-primary w-full" disabled={loading}>{loading ? 'Checking...' : 'Enter Studio'}</button>
          </form>
          <div className="mt-24 text-xs text-secondary">
            Don't have an account? <a href="http://localhost:3000/login" className="text-accent">Create one in E-porns</a>
          </div>
        </div>
      </div>
    )
  }



  return (
    <div className="app-layout">
      <aside className="sidebar">
        <div className="logo">LUMINA</div>
        <nav className="flex-1">
          <div className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`} onClick={() => setActiveTab('dashboard')}>
            Overview
          </div>
          <div className={`nav-item ${activeTab === 'upload' ? 'active' : ''}`} onClick={() => setActiveTab('upload')}>
            Upload
          </div>
          <div className={`nav-item ${activeTab === 'notifications' ? 'active' : ''}`} onClick={() => setActiveTab('notifications')}>
             Activity {notifications.filter(n => !n.read).length > 0 && <span className="notification-badge-pro badge-pro">{notifications.filter(n => !n.read).length}</span>}
          </div>
        </nav>
        <div className="nav-item" onClick={() => supabase.auth.signOut()}>Sign Out</div>
      </aside>

      <main className="main-content">
        {activeTab === 'dashboard' && (
          <div className="screen-fade">
            <div className="flex-between align-center mb-24 cursor-pointer gap-16">
              <div className="user-banner user-banner-clickable" onClick={() => setShowAccountPanel(true)}>
                <div className="user-avatar pos-relative">
                  {profileData?.avatar_url ? (
                    <img src={profileData.avatar_url} alt="Profile" className="avatar-img" />
                  ) : (
                    <div className="avatar-fallback">{studioName.charAt(0).toUpperCase()}</div>
                  )}
                  {profileData?.is_verified && (
                    <div className="verified-avatar-badge" title="Verified Creator">
                      <CheckCircle2 size={12} fill="var(--accent)" color="white" />
                    </div>
                  )}
                </div>
                <div className="user-details user-details-text">
                  <h3>
                      {studioName} 
                      {profileData?.is_verified && <span title="Verified Creator"><CheckCircle2 size={16} className="ml-8 text-accent" /></span>}
                  </h3>
                  <div className="flex align-center gap-8">
                    <p>Owner: {ownerName || session.user.email?.split('@')[0]}</p>
                    {countryCode && (
                       <img 
                         src={getFlagUrl(countryCode)} 
                         alt={countryCode} 
                         className="settings-flag"
                         onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            e.currentTarget.parentElement!.innerHTML += `<span>${countryCode}</span>`;
                         }}
                       />
                    )}
                  </div>
                </div>

              </div>
              
              <div 
                className="notification-bell notification-bell-btn glass-card" 
                onClick={() => setShowNotificationsPanel(true)}
              >
                <div className="notification-bell-icon">🔔</div>
                {notifications.filter(n => !n.read).length > 0 && (
                  <div className="notification-badge notification-badge-top">
                    {notifications.filter(n => !n.read).length}
                  </div>
                )}
              </div>
            </div>

            <h1 className="mb-24">Studio Status</h1>
             <div className="stat-grid mb-24">
              <div className={`stat-card stat-card-viewall ${showVideoLibrary ? 'stat-card-active' : ''}`} onClick={() => setShowVideoLibrary(!showVideoLibrary)}>
                <div className="stat-val">{formatNumber(videos.length)}</div>
                <div className="text-secondary">Videos Published — {showVideoLibrary ? 'Hide' : 'View All'}</div>
              </div>
              <div className="stat-card">
                <div className="stat-val">{formatNumber(videos.reduce((sum: number, v: Video) => sum + (v.views_count || 0), 0))}</div>
                <div className="text-secondary">Total Views</div>
              </div>
              <div className="stat-card">
                <div className="stat-val">{formatNumber(videos.filter((v: Video) => v.status === 'draft').length)}</div>
                <div className="text-secondary">Drafts</div>
              </div>
            </div>

            {showVideoLibrary && videos.length > 0 && (
              <div className="screen-fade">
                <div className="flex-between mb-24">
                  <h2>Video Library</h2>
                  <span className="text-secondary">{videos.length} total</span>
                </div>
                <div className="video-lib-grid">
                  {videos.map((vid: Video) => (
                    <div key={vid.id} className="glass-card vid-lib-card">
                      <div className="vid-lib-preview">
                        {vid.video_url ? (
                          <video src={vid.video_url} controls preload="metadata" className="vid-lib-preview-video" />
                        ) : (
                          <div className="vid-lib-preview-empty">No Preview</div>
                        )}
                      </div>
                      <div className="vid-lib-body">
                        <h4 className="vid-lib-title">{vid.caption || 'Untitled'}</h4>
                        <div className="vid-lib-meta">
                          {vid.duration && <span>{vid.duration < 60 ? `${vid.duration}s` : vid.duration < 3600 ? `${Math.round(vid.duration / 60)}m` : `${(vid.duration / 3600).toFixed(1)}h`}</span>}
                          {vid.category && <span className="badge-cat">{vid.category}</span>}
                          {vid.status && <span className={`badge-status ${vid.status === 'draft' ? 'badge-draft' : 'badge-live'}`}>{vid.status}</span>}
                        </div>
                        {vid.actors && <div className="vid-lib-detail"><strong>Actor:</strong> {vid.actors}</div>}
                        {vid.coplayer && <div className="vid-lib-detail"><strong>Coplayer:</strong> {vid.coplayer}</div>}
                        {vid.tags && <div className="vid-lib-detail"><strong>Tags:</strong> {vid.tags}</div>}
                        <div className="vid-analytics-bar mt-16 pt-16 vid-analytics-bar-divider">
                          <div className="flex-between align-center text-secondary mb-16 vid-analytics-stats">
                            <div className="analytic-item" title="Views">👁️ {vid.views_count || 0} views</div>
                            <div className="analytic-item" title="Likes">❤️ {vid.likes_count || 0} likes</div>
                            <div className="analytic-item" title="Comments">💬 {vid.comments_count || 0} comments</div>
                          </div>
                          
                          <button 
                            className="btn-outline w-full mb-12 btn-mini" 
                            onClick={() => setExpandedAnalytics(expandedAnalytics === vid.id ? null : vid.id)}
                          >
                            {expandedAnalytics === vid.id ? 'Hide Analytics' : 'View Analytics'}
                          </button>
                          
                          {expandedAnalytics === vid.id && (
                            <div className="analytics-expanded analytics-expanded-box p-recent-list mb-12 glass-card">
                              <h5 className="analytics-activity-title mb-8">Recent Activity</h5>
                              {videoNotifications[vid.id] && videoNotifications[vid.id].length > 0 ? (
                                <ul className="m-0 p-0 text-secondary analytics-activity-list">
                                  {videoNotifications[vid.id].slice(0, 5).map((n: Notification) => (
                                    <li key={n.id} className="analytics-activity-item mb-8 p-8">
                                      • Someone {
                                        n.type === 'view' ? 'watched' : 
                                        n.type === 'comment' ? 'commented on' : 
                                        n.type === 'like' ? 'liked' : 
                                        (n.type || '').replace('_', ' ')
                                      } this video
                                      <div className="analytics-activity-time mt-4">
                                        {formatTimeAgo(new Date(n.created_at))} ago
                                      </div>
                                    </li>
                                  ))}
                                </ul>
                              ) : (
                                <div className="text-secondary analytics-empty-text">No activity recorded yet in the database.</div>
                              )}
                            </div>
                          )}
                        </div>
                        
                        <div className="flex-between align-center mt-8">
                          <div className="vid-lib-detail text-secondary vid-date-text m-0">
                            {new Date(vid.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </div>
                          <button 
                            className="btn-outline vid-delete-btn text-danger border-danger" 
                            onClick={() => handleDeleteVideo(vid.id)}
                          >
                            Delete Video
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {showVideoLibrary && videos.length === 0 && (
              <div className="glass-card text-center p-40">
                <h3>No videos yet</h3>
                <p className="text-secondary">Upload your first video from the Upload tab</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'upload' && (
          <div className="screen-fade">
            <div className="upload-container">
              {pendingUploads.length === 0 ? (
                <label className="upload-area upload-area-label w-full flex-center block">
                  <input type="file" className="hidden" onChange={handleFileChange} disabled={isBulkUploading} accept="video/*" multiple title="Video Upload" />
                  <div className="text-center">
                    <div className="fs-40 upload-icon-large">↑</div>
                    <h3>Drop videos here or click to browse</h3>
                    <p className="text-secondary mt-8">Select up to 4 videos at once • Auto duration enabled</p>
                  </div>
                </label>
              ) : pendingUploads.length === 1 ? (
                /* SINGLE UPLOAD - Focused Layout */
                <div className={`glass-card screen-fade ${pendingUploads[0].status === 'completed' ? 'single-upload-card-completed' : ''}`}>
                  <div className="flex-between mb-24">
                    <h2>Single Video Details</h2>
                    <button className="btn-outline" onClick={() => setPendingUploads([])} disabled={isBulkUploading}>Cancel</button>
                  </div>
                  
                  <div className="grid-1 gap-24">
                    <div className="grid-2 gap-24 align-center">
                       <div className="card-preview single-upload-video-box single-upload-video-box-fixed">
                          <video 
                            src={pendingUploads[0].previewUrl} 
                            controls 
                            className="single-upload-video"
                          />
                       </div>
                       <div className="thumbnail-selector thumbnail-selector-container">
                          <label className="text-secondary block mb-12">Video Cover / Thumbnail</label>
                          <div className="thumbnail-preview-box mb-12 flex-center pos-relative">
                             {pendingUploads[0].thumbnailPreview ? (
                               <img src={pendingUploads[0].thumbnailPreview} alt="Thumb" className="avatar-img" />
                             ) : (
                               <div className="flex-center text-secondary h-full">No Thumbnail</div>
                             )}
                          </div>
                          <div className="flex gap-8 justify-center">
                             <button className="btn-outline thumb-action-btn" onClick={() => regenerateThumb(pendingUploads[0].id)}>Auto Gen</button>
                             <label className="btn-outline cursor-pointer thumb-action-btn">
                                Pick Image
                                <input type="file" className="hidden" accept="image/*" onChange={(e) => handleCustomThumbnail(pendingUploads[0].id, e)} />
                             </label>
                          </div>
                       </div>
                    </div>
                    
                    <div className="grid-2 gap-24">
                      <div>
                         <label className="text-secondary block mb-8">Video Title</label>
                         <input type="text" className="input-field" value={pendingUploads[0].vtitle} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vtitle', e.target.value)} title="Title" />
                      </div>
                      <div>
                         <label className="text-secondary block mb-8">Category</label>
                         <select className="input-field" value={pendingUploads[0].vcategory} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vcategory', e.target.value)} title="Category">
                            <option value="">Select Category</option>
                            <option value="Premium">Premium</option>
                            <option value="Amateur">Amateur</option>
                         </select>
                      </div>
                    </div>

                    <div className="mb-16">
                      <label className="flex align-center gap-8 cursor-pointer">
                        <input 
                          type="checkbox" 
                          checked={pendingUploads[0].isPremium} 
                          onChange={e => updateUploadDetail(pendingUploads[0].id, 'isPremium', e.target.checked)}
                          className="w-16 h-16"
                        />
                        <span className="text-secondary">Mark as Premium Only (Exclusive to subscribers)</span>
                      </label>
                    </div>

                    <div className="grid-2 gap-24">
                       <div>
                          <label className="text-secondary block mb-8">Duration</label>
                          <div className="flex gap-8">
                            <input type="text" className="input-field flex-1" value={pendingUploads[0].vduration} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vduration', e.target.value)} title="Duration" />
                            <select className="input-field w-90" value={pendingUploads[0].vunit} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vunit', e.target.value)} title="Unit">
                               <option value="sec">Sec</option><option value="min">Min</option><option value="hr">Hour</option>
                            </select>
                          </div>
                       </div>
                       <div>
                          <label className="text-secondary block mb-8">Main Actor</label>
                          <input type="text" className="input-field" value={pendingUploads[0].vactors} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vactors', e.target.value)} title="Actor" />
                       </div>
                    </div>

                    <div className="grid-2 gap-24">
                       <div>
                          <label className="text-secondary block mb-8">Coplayer Option</label>
                          <input type="text" className="input-field" placeholder="Collaborator name..." value={pendingUploads[0].vcoplayer} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vcoplayer', e.target.value)} title="Coplayer" />
                       </div>
                       <div>
                          <label className="text-secondary block mb-8">Tags</label>
                          <input type="text" className="input-field" value={pendingUploads[0].vtags} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vtags', e.target.value)} placeholder="tag1, tag2..." title="Tags" />
                       </div>
                    </div>

                    <div>
                       <label className="text-secondary block mb-8">Subtags</label>
                       <input type="text" className="input-field" value={pendingUploads[0].vsubtags} onChange={e => updateUploadDetail(pendingUploads[0].id, 'vsubtags', e.target.value)} title="Subtags" />
                    </div>

                    <div className="flex gap-16 mt-24">
                      <button className="btn-outline flex-1 btn-lg" onClick={() => setTargetStatus(pendingUploads[0].id, 'draft')} disabled={isBulkUploading || pendingUploads[0].status === 'completed'}>
                        Save as Draft
                      </button>
                      <button className="btn-primary flex-1 btn-lg" onClick={() => setTargetStatus(pendingUploads[0].id, 'published')} disabled={isBulkUploading || pendingUploads[0].status === 'completed'}>
                        {isBulkUploading ? `Publishing ${pendingUploads[0].progress}%` : 'Publish Final'}
                      </button>
                    </div>
                  </div>
                  {pendingUploads[0].status === 'uploading' && (
                    <div className="progress-bar w-full mt-24">
                      {/* eslint-disable-next-line react/forbid-dom-props */}
                      <div className="progress-fill" style={{ '--progress-width': `${pendingUploads[0].progress}%` } as React.CSSProperties} />
                    </div>
                  )}
                  {pendingUploads[0].status === 'completed' && <div className="text-center mt-12 bg-success-faint p-12 br-12">✅ Video Published Successfully!</div>}
                </div>
              ) : (
                /* BATCH UPLOAD - Grid Layout */
                <div className="batch-grid screen-fade">
                  <div className="flex-between mb-24">
                    <h2>Batch Mode <span className="text-secondary">({pendingUploads.length} Videos)</span></h2>
                    <div className="flex gap-12">
                      <button className="btn-outline" onClick={() => setPendingUploads([])} disabled={isBulkUploading}>Cancel Batch</button>
                      <button className="btn-primary" onClick={handleBulkUpload} disabled={isBulkUploading || pendingUploads.every(u => u.status === 'completed')}>
                        {isBulkUploading ? 'Publishing Batch...' : 'Publish All'}
                      </button>
                    </div>
                  </div>

                  <div className="upload-list-grid">
                    {pendingUploads.map(upload => (
                      <div key={upload.id} className={`glass-card mb-24 position-relative ${upload.status === 'completed' ? 'batch-upload-card-completed' : ''}`}>
                      <div className="grid-1 gap-16">
                        <div className="flex gap-16 align-center">
                           <div className="card-preview batch-upload-thumbnail-box position-relative">
                             <video src={upload.previewUrl} className="batch-upload-thumbnail-video" />
                             {upload.thumbnailPreview && (
                               <div className="batch-thumb-overlay">
                                  <img src={upload.thumbnailPreview} alt="T" className="batch-thumb-mini" />
                               </div>
                             )}
                           </div>
                           <div className="flex-1">
                              <input type="text" className="input-field" value={upload.vtitle} onChange={e => updateUploadDetail(upload.id, 'vtitle', e.target.value)} title="Title" />
                              <div className="flex gap-12 align-center">
                                 <input type="text" className="input-field flex-1" placeholder="Actor" value={upload.vactors} onChange={updateUploadDetail ? (e => updateUploadDetail(upload.id, 'vactors', e.target.value)) : undefined} title="Actor" />
                                 <button className="btn-outline thumb-mini-btn" onClick={() => regenerateThumb(upload.id)}>Regen Thumb</button>
                              </div>
                           </div>
                        </div>

                        <div className="grid-2 gap-12">
                           <div className="flex gap-8">
                             <input type="text" className="input-field flex-1" value={upload.vduration} onChange={e => updateUploadDetail(upload.id, 'vduration', e.target.value)} title="Duration" />
                             <select className="input-field w-70" value={upload.vunit} onChange={e => updateUploadDetail(upload.id, 'vunit', e.target.value)} title="Unit">
                                <option value="sec">Sec</option><option value="min">Min</option><option value="hr">Hour</option>
                             </select>
                           </div>
                           <select className="input-field" value={upload.vcategory} onChange={e => updateUploadDetail(upload.id, 'vcategory', e.target.value)} title="Category">
                              <option value="">Category</option>
                              <option value="Premium">Premium</option><option value="Amateur">Amateur</option>
                           </select>
                        </div>

                         <div className="mb-8">
                            <label className="flex align-center gap-8 cursor-pointer">
                               <input 
                                 type="checkbox" 
                                 checked={upload.isPremium} 
                                 onChange={e => updateUploadDetail(upload.id, 'isPremium', e.target.checked)}
                               />
                               <span className="text-secondary text-xs">Premium Only</span>
                            </label>
                         </div>

                        {upload.status === 'uploading' && (
                           <div className="progress-bar w-full">
                             {/* eslint-disable-next-line react/forbid-dom-props */}
                             <div className="progress-fill" style={{ '--progress-width': `${upload.progress}%` } as React.CSSProperties} />
                           </div>
                        )}
                        {upload.status === 'completed' && <div className="text-secondary batch-upload-status-success">✅ {upload.targetStatus === 'draft' ? 'Draft Saved' : 'Published'}</div>}
                        
                        {!isBulkUploading && upload.status === 'pending' && (
                           <div className="flex gap-8">
                              <button className="btn-outline flex-1 batch-upload-action-btn" onClick={() => setTargetStatus(upload.id, 'draft')}>Draft</button>
                              <button className="btn-primary flex-1 batch-upload-action-btn" onClick={() => setTargetStatus(upload.id, 'published')}>Publish</button>
                           </div>
                        )}
                      </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'notifications' && (
          <div className="screen-fade">
             <div className="flex-between align-center mb-24">
                <h1>Recent Activity</h1>
                <button className="btn-outline" onClick={handleMarkAllRead}>Mark all read</button>
             </div>
             
             <div className="glass-card">
                {notifications.length === 0 ? (
                  <div className="text-secondary text-center p-40">No activity recorded yet.</div>
                ) : (
                  <div className="notification-full-list">
                    {notifications.map(notif => (
                      <div key={notif.id} className={`notif-item-row flex align-center gap-16 ${notif.read ? 'notif-read' : 'notif-unread'}`}>
                        <div className="user-avatar notif-actor-avatar-box">
                           {notif.actor?.avatar_url ? (
                             <img src={notif.actor.avatar_url} alt="Avatar" className="avatar-img" />
                           ) : (
                             <div className="avatar-fallback">{(notif.actor?.username || notif.actor?.full_name || 'U').charAt(0).toUpperCase()}</div>
                           )}
                        </div>
                        <div className="flex-1">
                           <p className="m-0">
                              <strong>{notif.actor?.username || notif.actor?.full_name || 'Someone'}</strong> 
                              {notif.type === 'follow' ? ' started following you' : 
                                ` ${notif.type === 'like' ? 'liked' : notif.type === 'view' ? 'watched' : notif.type === 'comment' ? 'commented on' : notif.type} your video${notif.video?.caption ? ` "${notif.video.caption}"` : ''}`
                              }
                           </p>
                           <small className="text-secondary">{formatTimeAgo(new Date(notif.created_at))} ago</small>
                        </div>
                        {notif.video?.thumbnail_url && (
                          <div className="notif-thumbnail-box">
                             <img src={notif.video.thumbnail_url} alt="Thumbnail" className="notif-thumbnail-img" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
             </div>
          </div>
        )}
      </main>

      {/* Notifications Side Panel */}
      {showNotificationsPanel && (
        <div className="overlay" onClick={() => setShowNotificationsPanel(false)}>
          <div className="side-panel" onClick={e => e.stopPropagation()}>
            <div className="panel-header">
              <h3>Sidebar Alert</h3>
              <div className="flex gap-8">
                <button className="close-btn" onClick={handleMarkAllRead} title="Mark all as read">✓</button>
                <button className="close-btn" onClick={() => setShowNotificationsPanel(false)}>×</button>
              </div>
            </div>
            <div className="panel-body">
              <button 
                className="btn-outline w-full mb-16 batch-upload-action-btn" 
                onClick={() => { setActiveTab('notifications'); setShowNotificationsPanel(false); }}
              >
                View Full History
              </button>
              {notifications.length === 0 ? (
                <div className="text-secondary text-center mt-24">No notifications yet.</div>
              ) : (
                <div className="notification-list">
                  {notifications.map(notif => (
                    <div key={notif.id} className={`glass-card mb-12 p-12 ${notif.read ? '' : 'notif-sidebar-unread'}`}>
                      <div className="flex align-center gap-12">
                        {notif.actor?.avatar_url ? (
                          <img src={notif.actor.avatar_url} alt="Actor" className="notif-sidebar-avatar" />
                        ) : (
                          <div className="notif-sidebar-actor-placeholder">
                            {(notif.actor?.username || notif.actor?.full_name || 'U').charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="notif-sidebar-text">
                            <strong>{notif.actor?.username || notif.actor?.full_name || 'Someone'}</strong> 
                            {notif.type === 'follow' ? ' started following you' :
                              ` ${notif.type === 'view' ? 'watched' : notif.type === 'comment' ? 'commented on' : notif.type.replace('_', ' ')}${notif.video?.caption ? ` on "${notif.video.caption}"` : ''}`
                            }
                          </p>
                          <small className="text-secondary">{formatTimeAgo(new Date(notif.created_at))} ago</small>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Account Details Side Panel */}
      {showAccountPanel && (
        <div className="overlay" onClick={() => setShowAccountPanel(false)}>
          <div className="side-panel" onClick={e => e.stopPropagation()}>
            <div className="panel-header">
              <h2>Account Details</h2>
              <button className="btn-outline" onClick={() => setShowAccountPanel(false)}>Close</button>
            </div>
            
            <div className="account-grid">
              <div className="account-card text-center">
                 <div className="account-label mb-12">Profile Image</div>
                  <div className="flex-center mb-12">
                    <div className="user-avatar account-profile-avatar-box">
                      {profileData?.avatar_url ? (
                        <img src={profileData.avatar_url} alt="Avatar" className="avatar-img" />
                      ) : (
                        <div className="avatar-fallback">{studioName.charAt(0).toUpperCase()}</div>
                      )}
                      {profileData?.is_verified && (
                        <div className="verified-avatar-badge" title="Verified Creator">
                          <CheckCircle2 size={14} fill="var(--accent)" color="white" />
                        </div>
                      )}
                    </div>
                  </div>
                 <label className="btn-outline block cursor-pointer batch-upload-action-btn">
                    {updatingProfile ? 'Uploading...' : 'Change Image'}
                    <input type="file" className="hidden" accept="image/*" onChange={handleProfileImageUpload} disabled={updatingProfile} />
                 </label>
              </div>
              <div className="account-card">
                 <div className="account-label">Studio Management</div>
                 <input 
                   type="text" 
                   className="input-field mb-8" 
                   placeholder="Studio Name" 
                   value={studioName} 
                   onChange={e => setStudioName(e.target.value)} 
                 />
                 <input 
                   type="text" 
                   className="input-field" 
                   placeholder="CEO / Owner Name" 
                   value={ownerName} 
                   onChange={e => setOwnerName(e.target.value)} 
                 />
                 <button 
                  className="btn-outline w-full mt-12 batch-upload-action-btn" 
                  onClick={async () => {
                    const { error } = await supabase.from('profiles').update({ full_name: studioName, bio: ownerName }).eq('id', session.user.id)
                    if (error) alert(error.message)
                    else { alert('Details Saved!'); fetchProfile(); }
                  }}
                 >
                   Save Details
                 </button>
              </div>
              <div className="account-card">
                <div className="account-label">User ID</div>
                <div className="account-val account-profile-id">{session.user.id}</div>
              </div>
            </div>

            <button className="btn-primary w-full mt-40" onClick={() => supabase.auth.signOut()}>
              Sign Out Securely
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
