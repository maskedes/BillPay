"use client";

import Link from 'next/link';
import { Search, Compass, Menu, User, Bell, Upload, LogOut, X, TrendingUp, Hash, Settings, CreditCard, Shield, Moon, Globe, Sun } from 'lucide-react';
import { useState, useEffect, Suspense } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { supabase } from '@/lib/supabase';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import SettingsModal from '@/components/ui/SettingsModal';
import styles from './Navbar.module.css';

function NavbarContent() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [user, setUser] = useState<any>(null);
  const { theme, toggleTheme } = useTheme();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (showDrawer || showProfilePanel) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'auto';
    }
    return () => { document.body.style.overflow = 'auto'; };
  }, [showDrawer, showProfilePanel]);

  const [searchQuery, setSearchQuery] = useState('');
  const [categorySearch, setCategorySearch] = useState('');

  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [countryCode, setCountryCode] = useState<string | null>(null);

  const getFlagUrl = (code: string) => {
    if (!code) return '';
    return `https://flagcdn.com/w40/${code.toLowerCase()}.png`;
  };


  useEffect(() => {
    const init = async () => {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      setUser(authUser);
      
      // Auto-detect country
      const savedCode = localStorage.getItem('user-country');
      if (savedCode) {
        setCountryCode(savedCode);
      } else {
        try {
          const res = await fetch('https://ipwho.is/');
          const data = await res.json();
          if (data.country_code) {
            console.log("Country Detected (Navbar):", data.country_code);
            setCountryCode(data.country_code);
            localStorage.setItem('user-country', data.country_code);
            
            // If user logged in, save to profile
            if (authUser) {
              await supabase
                .from('profiles')
                .update({ country_code: data.country_code, country_name: data.country_name })
                .eq('id', authUser.id);
            }
          }
        } catch (e) {
          console.error("Failed to detect country", e);
        }
      }

      if (authUser) {
        fetchNotifications(authUser.id);
        setupRealtime(authUser.id);
      }
    };
    init();
  }, []);

  const fetchNotifications = async (userId: string) => {
    const { data } = await supabase
      .from('notifications')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);
    
    if (data) setNotifications(data);

    const { count } = await supabase
      .from('notifications')
      .select('*', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('read', false);
    
    setUnreadCount(count || 0);
  };

  const setupRealtime = (userId: string) => {
    supabase
      .channel(`user-notifs-${userId}`)
      .on('postgres_changes', { 
        event: 'INSERT', 
        schema: 'public', 
        table: 'notifications',
        filter: `user_id=eq.${userId}`
      }, (payload) => {
        setNotifications(prev => [payload.new, ...prev.slice(0, 4)]);
        setUnreadCount(c => c + 1);
      })
      .subscribe();
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    router.push('/');
  };

  const toggleNotifications = () => {
    setShowNotifications((prev) => {
      const next = !prev;
      if (next) {
        setShowProfilePanel(false);
        setShowUserMenu(false);
        setShowDrawer(false);
      }
      return next;
    });
  };

  const openProfilePanel = () => {
    setShowProfilePanel(true);
    setShowNotifications(false);
    setShowUserMenu(false);
    setShowDrawer(false);
  };

  // Placeholder removed, now using state-based notifications

  const categories = [
    'Hardcore', 'Amateur', 'Anal', 'POV', 'Creampie', 'Group Sex', 'Teen', 'MILF',
    'Blowjob', 'Busty', 'Big Booty', 'Ebony', 'Interracial', 'Latina', 'Mature', 'Trans', 'VR'
  ];

  useEffect(() => {
    const q = searchParams.get('q') || '';
    setSearchQuery(q);
  }, [searchParams]);

  useEffect(() => {
    // Only trigger live search redirect if we are on the home page (search page)
    // Or if the user has actually typed something new while on another page
    const currentQ = searchParams.get('q') || '';
    if (searchQuery === currentQ) return;

    const id = setTimeout(() => {
      const next = new URLSearchParams(searchParams.toString());
      const trimmed = searchQuery.trim();
      
      if (trimmed.length > 0) next.set('q', trimmed);
      else next.delete('q');

      // If we are NOT on home, only redirect if there's actually a query
      if (pathname !== '/' && trimmed.length === 0) return;

      router.push(`/?${next.toString()}`);
    }, 300);

    return () => clearTimeout(id);
  }, [searchQuery, router, searchParams, pathname]);

  const filteredCategories = categories.filter((c) =>
    c.toLowerCase().includes(categorySearch.trim().toLowerCase())
  );

  return (
    <>
      <nav className={styles.navbar}>
        <div className={styles.left}>
          <button 
            className={styles.menuBtn} 
            aria-label="Menu"
            onClick={() => {
              setShowDrawer(true);
              setShowNotifications(false);
              setShowProfilePanel(false);
              setShowUserMenu(false);
            }}
          >
            <Menu size={24} />
          </button>
          <Link href="/" className={styles.logo}>
            Lumina
          </Link>
        </div>

        <div className={styles.center}>
          <div className={styles.searchBar}>
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <button aria-label="Search">
              <Search size={20} />
            </button>
          </div>
        </div>

        <div className={styles.right}>
          <Link href="/upload">
            <button className={styles.iconBtn} aria-label="Go to Creator Studio">
              <Upload size={18} />
            </button>
          </Link>
          
          <div className={styles.popoverWrapper}>
            <button 
              className={styles.iconBtn} 
              aria-label="Notifications"
              onClick={toggleNotifications}
            >
              <Bell size={18} />
              {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
            </button>
            
            {showNotifications && (
              <div className={styles.dropdown}>
                <div className={styles.dropdownHeader}>
                  <h3>Notifications</h3>
                  <Link href="/notifications" className={styles.viewAll} onClick={() => setShowNotifications(false)}>View All</Link>
                </div>
                {notifications.length > 0 ? notifications.map(n => (
                  <Link href="/notifications" key={n.id} className={styles.notiItem} onClick={() => setShowNotifications(false)}>
                    <p>{n.type === 'view' ? 'Someone watched your video' : n.type === 'like' ? 'Someone liked your video' : 'New interaction'}</p>
                    <span>{new Date(n.created_at).toLocaleTimeString()}</span>
                  </Link>
                )) : (
                  <p className={styles.emptyText}>No new notifications</p>
                )}
              </div>
            )}
          </div>

          <div className={styles.popoverWrapper}>
            <button 
              className={styles.iconBtn} 
              aria-label="User Profile"
              onClick={() => setShowUserMenu(!showUserMenu)}
            >
              <div className={styles.profileWrapper}>
                <User size={18} />
              </div>
            </button>

            {showUserMenu && (
              <div className={styles.dropdown}>
                {user ? (
                  <>
                    <button 
                      className={styles.menuItem} 
                      onClick={() => {
                        openProfilePanel();
                      }}
                    >
                      <User size={18} /> My Profile
                    </button>
                    <button onClick={handleLogout} className={styles.menuItem}>
                      <LogOut size={18} /> Logout
                    </button>
                  </>
                ) : (
                  <Link href="/login" className={styles.menuItem}>
                    <User size={18} /> Login / Sign Up
                  </Link>
                )}
              </div>
            )}
          </div>
          
          <div className={styles.premiumContainer}>
            {countryCode && (
              <img 
                src={getFlagUrl(countryCode)} 
                alt={countryCode} 
                className={styles.flagImgClickable}
                title={`Premium available in ${countryCode} - Click to subscribe`}
                onClick={() => router.push('/billing')}
              />
            )}
            <button className="premium-btn" onClick={() => router.push('/billing')}>GO PREMIUM</button>
            <button 
              className={styles.iconBtn} 
              aria-label="Settings"
              onClick={() => setShowSettings(true)}
            >
              <Settings size={18} />
            </button>
          </div>
        </div>
      </nav>

      <SettingsModal 
        isOpen={showSettings} 
        onClose={() => setShowSettings(false)} 
      />

      {/* Side Drawer Panel */}
      {showDrawer && (
        <div className={styles.drawerOverlay} onClick={() => setShowDrawer(false)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <Link href="/" className={styles.logo} onClick={() => setShowDrawer(false)}>
                Lumina
              </Link>
              <button 
                className={styles.closeBtn} 
                onClick={() => setShowDrawer(false)}
                aria-label="Close menu"
              >
                <X size={24} />
              </button>
            </div>

            <div className={styles.drawerContent}>
              <div className={styles.drawerSection}>
                <Link href="/" className={styles.drawerLink} onClick={() => setShowDrawer(false)}>
                  <Compass size={20} /> All Content
                </Link>
                <Link href="/" className={styles.drawerLink} onClick={() => setShowDrawer(false)}>
                  <TrendingUp size={20} /> Trending
                </Link>
              </div>

              <div className={styles.divider} />

              <div className={styles.drawerSection}>
                <h3 className={styles.drawerSubTitle}>Categories</h3>
                <div className={styles.searchBar}>
                  <input
                    type="text"
                    placeholder="Search categories..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch(e.target.value)}
                  />
                  <button aria-label="Search categories">
                    <Search size={18} />
                  </button>
                </div>
                <div className={styles.categoryList}>
                  {filteredCategories.map(cat => (
                    <Link 
                      key={cat} 
                      href={`/?category=${cat}`} 
                      className={styles.drawerLink}
                      onClick={() => setShowDrawer(false)}
                    >
                      <Hash size={18} /> {cat}
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Profile & Account Management Panel */}
      {showProfilePanel && (
        <div className={styles.drawerOverlay} onClick={() => setShowProfilePanel(false)}>
          <div className={`${styles.drawer} ${styles.rightDrawer}`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <h2 className={styles.drawerTitle}>Account Management</h2>
              <button 
                className={styles.closeBtn} 
                onClick={() => setShowProfilePanel(false)}
                aria-label="Close profile panel"
              >
                <X size={24} />
              </button>
            </div>

            <div className={styles.drawerContent}>
              <div className={styles.profileSummary}>
                <div className={styles.avatarLarge}>
                   {user?.user_metadata?.avatar_url ? (
                     <img src={user.user_metadata.avatar_url} alt="Avatar" />
                   ) : (
                     user?.email?.charAt(0).toUpperCase() || <User size={40} />
                   )}
                </div>
                <h3>{user?.user_metadata?.full_name || user?.user_metadata?.username || user?.email?.split('@')[0] || 'User'}</h3>
                <div className={styles.profileEmailContainer}>
                   <p className={styles.emailText}>{user?.email}</p>
                   {countryCode && (
                     <img 
                       src={getFlagUrl(countryCode)} 
                       alt={countryCode} 
                       className={styles.settingsFlag}
                     />
                   )}
                </div>

                <Link href={`/profile/${user?.id}`} className={styles.viewProfileBtn} onClick={() => setShowProfilePanel(false)}>
                  View Public Profile
                </Link>

                {/* Mobile-only actions relocated from Navbar */}
                <div className={styles.mobileOnlyActions}>
                   <Link href="/billing" className={styles.premiumDrawerBtn} onClick={() => setShowProfilePanel(false)}>
                      GO PREMIUM
                   </Link>
                   <Link href="/upload" className={styles.drawerLink} onClick={() => setShowProfilePanel(false)}>
                      <Upload size={20} /> Upload Content
                   </Link>
                </div>
              </div>

              <div className={styles.divider} />

              <div className={styles.drawerSection}>
                <h3 className={styles.drawerSubTitle}>Account</h3>
                <button 
                  className={styles.drawerLink} 
                  onClick={() => {
                    setShowProfilePanel(false);
                    setShowNotifications(true);
                  }}
                >
                  <Bell size={20} /> Notifications
                </button>
                <Link href="/billing" className={styles.drawerLink} onClick={() => setShowProfilePanel(false)}><CreditCard size={20} /> Billing & Premium</Link>
                <button className={styles.drawerLink}><Shield size={20} /> Privacy & Safety</button>
              </div>

              <div className={styles.divider} />

              <div className={styles.drawerSection}>
                <h3 className={styles.drawerSubTitle}>Preferences</h3>
                <button className={styles.drawerLink} onClick={toggleTheme}>
                  {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
                  {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </button>
              </div>

              <div className={styles.divider} />

              <div className={styles.drawerSection}>
                <button onClick={handleLogout} className={`${styles.drawerLink} ${styles.logoutText}`}>
                  <LogOut size={20} /> Logout
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function Navbar() {
  return (
    <Suspense fallback={<div className={styles.navbarPlaceholder} />}>
      <NavbarContent />
    </Suspense>
  );
}
