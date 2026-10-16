"use client";

import Link from 'next/link';
import { Search, Compass, Menu, LogOut, X, Hash, CreditCard, Shield, Moon, Globe, Sun } from 'lucide-react';
import LiveIcon from '@/components/icons/LiveIcon';
import TrendingIcon from '@/components/icons/TrendingIcon';
import UploadIcon from '@/components/icons/UploadIcon';
import { useState, useEffect, Suspense } from 'react';
import { useTheme } from '@/components/theme/ThemeProvider';
import { supabase } from '@/lib/supabase';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import styles from './Navbar.module.css';

function NavbarContent() {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showProfilePanel, setShowProfilePanel] = useState(false);
  const [isSortExpanded, setIsSortExpanded] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [toast, setToast] = useState<{message: string, type: string} | null>(null);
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
        
        // Only setup realtime if enabled
        const notifsEnabled = localStorage.getItem('notifications-enabled') !== 'false';
        if (notifsEnabled) {
          setupRealtime(authUser.id);
        }
      }
    };
    init();

    // Listen for country changes from settings page
    const handleCountryChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail?.countryCode) {
        setCountryCode(detail.countryCode);
        localStorage.setItem('user-country', detail.countryCode);
      }
    };
    window.addEventListener('countryChanged', handleCountryChange);
    return () => {
      window.removeEventListener('countryChanged', handleCountryChange);
    };
  }, []);

  // Close dropdowns when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(`.${styles.popoverWrapper}`)) {
        setShowNotifications(false);
        setShowUserMenu(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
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
        const newNotif = payload.new as any;
        setNotifications(prev => [newNotif, ...prev.slice(0, 4)]);
        setUnreadCount(c => c + 1);
        
        // Custom Toast logic
        const message = newNotif.type === 'like' ? 'New Like received!' : 
                        newNotif.type === 'comment' ? 'New Comment on your video' : 
                        'New interaction detected';
        
        setToast({ message, type: newNotif.type });
        setTimeout(() => setToast(null), 4000);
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

  const sortOptions = [
    { label: 'Newest', value: 'newest' },
    { label: 'Oldest', value: 'oldest' },
    { label: 'Longest', value: 'longest' },
    { label: 'Shortest', value: 'shortest' },
  ];

  const currentSort = searchParams.get('sortBy') || 'newest';

  const handleSortClick = (value: string | undefined) => {
    const next = new URLSearchParams(searchParams.toString());
    if (value) next.set('sortBy', value);
    else next.delete('sortBy');
    next.set('page', '1');
    router.push(`/?${next.toString()}`);
    setIsSortExpanded(false);
  };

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
            <img src="/favicon.svg" alt="Lumina Logo" className={styles.logoImage} width={40} height={40} />
            <span className={styles.logoText}>LUMINA</span>
          </Link>

          <div className={styles.navLinks}>
            <Link href="/" className={`${styles.navLink} ${pathname === '/' && !searchParams.get('sortBy') ? styles.navLinkActive : ''}`}>
              Discover
            </Link>
            <Link href="/?sortBy=newest" className={`${styles.navLink} ${searchParams.get('sortBy') === 'newest' ? styles.navLinkActive : ''}`}>
              Trending
            </Link>
            <Link href="/live" className={`${styles.navLink} ${pathname === '/live' ? styles.navLinkActive : ''}`}>
              Live
            </Link>
            <Link href="/about" className={`${styles.navLink} ${pathname === '/about' ? styles.navLinkActive : ''}`}>
              About
            </Link>
          </div>
        </div>


        <div className={`${styles.center} ${isMobileSearchOpen ? styles.centerMobileActive : ''}`}>
          <div className={styles.searchBar}>
             <button 
               className={styles.closeSearchBtn} 
               onClick={() => setIsMobileSearchOpen(false)}
               aria-label="Close search"
               title="Close search"
             >
               <X size={20} />
             </button>
            <Search className={styles.searchIcon} size={18} />
            <input
              type="text"
              placeholder="Search..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className={styles.right}>
          {/* Mobile Search Toggle */}
          <button 
            className={styles.mobileSearchBtn} 
            onClick={() => setIsMobileSearchOpen(true)}
            aria-label="Open search"
          >
            <Search size={22} />
          </button>
          {/* Global Explore & Sort Widget */}
          {pathname === '/' && (
            <div className={`${styles.globalSortWrapper} ${isSortExpanded ? styles.expanded : ''}`}>
               <button 
                 className={styles.exploreBtn}
                 onClick={() => {
                   if (isSortExpanded) setIsSortExpanded(false);
                   const next = new URLSearchParams();
                   router.push('/');
                 }}
               >
                 <Compass size={18} className={styles.exploreIcon} />
                 <span>Explore</span>
               </button>
               
               <div className={styles.sortStatus} onClick={() => setIsSortExpanded(!isSortExpanded)}>
                 <span className={styles.sortLabel}>Sort:</span>
                 <span className={styles.currentSortText}>
                   {sortOptions.find(o => o.value === currentSort)?.label || 'Newest'}
                 </span>
               </div>

               {isSortExpanded && (
                 <div className={styles.sortDropdown}>
                   {sortOptions.map(opt => (
                     <button 
                       key={opt.value}
                       className={`${styles.sortItem} ${currentSort === opt.value ? styles.activeSort : ''}`}
                       onClick={() => handleSortClick(opt.value)}
                     >
                       {opt.label}
                     </button>
                   ))}
                 </div>
               )}
            </div>
          )}

          <button
            className={styles.iconBtn}
            aria-label="Go to Creator Studio"
            onClick={() => {
              if (!user) {
                window.dispatchEvent(new Event('auth-required'));
                return;
              }
              router.push('/upload');
            }}
          >
            <UploadIcon size={18} />
          </button>
          
          <button
            className={`${styles.iconBtn} ${styles.alwaysVisible}`}
            aria-label="Notifications"
            onClick={() => {
              if (!user) {
                window.dispatchEvent(new Event('auth-required'));
                return;
              }
              router.push('/notifications');
            }}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
              <path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2m.995-14.901a1 1 0 1 0-1.99 0A5 5 0 0 0 3 6c0 1.098-.5 6-2 7h14c-1.5-1-2-5.902-2-7 0-2.42-1.72-4.44-4.005-4.901"/>
            </svg>
            {unreadCount > 0 && <span className={styles.badge}>{unreadCount}</span>}
          </button>

          <div className={styles.popoverWrapper}>
            <button 
              className={styles.iconBtn} 
              aria-label="User Profile"
              onClick={() => {
                if (user) {
                  // Authenticated → go to manage account
                  router.push('/account');
                } else {
                  // Not authenticated → show login/signup modal
                  window.dispatchEvent(new Event('auth-required'));
                }
              }}
            >
              <div className={styles.profileWrapper}>
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/>
                  <path fillRule="evenodd" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8m8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1"/>
                </svg>
              </div>
            </button>
          </div>
          
          <div className={styles.premiumContainer}>
            <button className="premium-btn" onClick={() => router.push('/billing')}>GO PREMIUM</button>
            <Link href="/settings">
              <button 
                className={styles.iconBtn} 
                aria-label="Settings"
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16">
                  <path d="M9.405 1.05c-.413-1.4-2.397-1.4-2.81 0l-.1.34a1.464 1.464 0 0 1-2.105.872l-.31-.17c-1.283-.698-2.686.705-1.987 1.987l.169.311c.446.82.023 1.841-.872 2.105l-.34.1c-1.4.413-1.4 2.397 0 2.81l.34.1a1.464 1.464 0 0 1 .872 2.105l-.17.31c-.698 1.283.705 2.686 1.987 1.987l.311-.169a1.464 1.464 0 0 1 2.105.872l.1.34c.413 1.4 2.397 1.4 2.81 0l.1-.34a1.464 1.464 0 0 1 2.105-.872l.31.17c1.283.698 2.686-.705 1.987-1.987l-.169-.311a1.464 1.464 0 0 1 .872-2.105l.34-.1c1.4-.413 1.4-2.397 0-2.81l-.34-.1a1.464 1.464 0 0 1-.872-2.105l.17-.31c.698-1.283-.705-2.686-1.987-1.987l-.311.169a1.464 1.464 0 0 1-2.105-.872zM8 10.93a2.929 2.929 0 1 1 0-5.86 2.929 2.929 0 0 1 0 5.858z"/>
                </svg>
                {countryCode && (
                  <img 
                    src={getFlagUrl(countryCode)} 
                    alt={countryCode} 
                    className={styles.settingsFlagBadge}
                    title={`Region: ${countryCode}`}
                    width={14}
                    height={14}
                  />
                )}
              </button>
            </Link>
          </div>
        </div>
      </nav>

      {/* Side Drawer Panel */}
      {showDrawer && (
        <div className={styles.drawerOverlay} onClick={() => setShowDrawer(false)}>
          <div className={styles.drawer} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <Link href="/" className={styles.logo} onClick={() => setShowDrawer(false)}>
                <img src="/favicon.svg" alt="Lumina Logo" className={styles.logoImage} width={40} height={40} />
                <span className={styles.logoText}>Lumina Pornz</span>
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
                  <TrendingIcon size={20} /> Trending
                </Link>
                <Link href="/live" className={styles.drawerLink} onClick={() => setShowDrawer(false)}>
                  <LiveIcon size={20} /> Live shows
                </Link>
              </div>

              <div className={styles.divider} />

              <div className={styles.drawerSection}>
                <h3 className={styles.drawerSubTitle}>Categories</h3>
                <div className={styles.searchBar}>
                  <Search className={styles.searchIcon} size={18} />
                  <input
                    type="text"
                    placeholder="Search categories..."
                    value={categorySearch}
                    onChange={(e) => setCategorySearch((e.target as HTMLInputElement).value)}
                  />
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
              <div className={styles.drawerHeaderActions}>
                <Link 
                  href="/settings" 
                  className={styles.settingsIconBtn} 
                  onClick={() => setShowProfilePanel(false)}
                  aria-label="Account Settings"
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M9.405 1.05c-.413-1.4-2.397-1.4-2.81 0l-.1.34a1.464 1.464 0 0 1-2.105.872l-.31-.17c-1.283-.698-2.686.705-1.987 1.987l.169.311c.446.82.023 1.841-.872 2.105l-.34.1c-1.4.413-1.4 2.397 0 2.81l.34.1a1.464 1.464 0 0 1 .872 2.105l-.17.31c-.698 1.283.705 2.686 1.987 1.987l.311-.169a1.464 1.464 0 0 1 2.105.872l.1.34c.413 1.4 2.397 1.4 2.81 0l.1-.34a1.464 1.464 0 0 1 2.105-.872l.31.17c1.283.698 2.686-.705 1.987-1.987l-.169-.311a1.464 1.464 0 0 1 .872-2.105l.34-.1c1.4-.413 1.4-2.397 0-2.81l-.34-.1a1.464 1.464 0 0 1-.872-2.105l.17-.31c.698-1.283-.705-2.686-1.987-1.987l-.311.169a1.464 1.464 0 0 1-2.105-.872zM8 10.93a2.929 2.929 0 1 1 0-5.86 2.929 2.929 0 0 1 0 5.858z"/>
                  </svg>
                </Link>
                <button 
                  className={styles.closeBtn} 
                  onClick={() => setShowProfilePanel(false)}
                  aria-label="Close profile panel"
                >
                  <X size={24} />
                </button>
              </div>
            </div>

            <div className={styles.drawerContent}>
              <div className={styles.profileSummary}>
                <div className={styles.avatarLarge}>
                   {user?.user_metadata?.avatar_url ? (
                     <img src={user.user_metadata.avatar_url} alt="Avatar" />
                   ) : (
                     user?.email?.charAt(0).toUpperCase() || (
                    <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" fill="currentColor" viewBox="0 0 16 16"><path d="M11 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0"/><path fillRule="evenodd" d="M0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8m8-7a7 7 0 0 0-5.468 11.37C3.242 11.226 4.805 10 8 10s4.757 1.225 5.468 2.37A7 7 0 0 0 8 1"/></svg>
                  )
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
                        width={20}
                        height={15}
                     />
                   )}
                </div>

                <div className={styles.profileActionRow}>
                  <Link href={`/profile/${user?.id}`} className={styles.viewProfileBtn} onClick={() => setShowProfilePanel(false)}>
                    View Public Profile
                  </Link>
                  <Link href="/settings" className={styles.miniSettingsBtn} onClick={() => setShowProfilePanel(false)}>
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16">
                      <path d="M9.405 1.05c-.413-1.4-2.397-1.4-2.81 0l-.1.34a1.464 1.464 0 0 1-2.105.872l-.31-.17c-1.283-.698-2.686.705-1.987 1.987l.169.311c.446.82.023 1.841-.872 2.105l-.34.1c-1.4.413-1.4 2.397 0 2.81l.34.1a1.464 1.464 0 0 1 .872 2.105l-.17.31c-.698 1.283.705 2.686 1.987 1.987l.311-.169a1.464 1.464 0 0 1 2.105.872l.1.34c.413 1.4 2.397 1.4 2.81 0l.1-.34a1.464 1.464 0 0 1 2.105-.872l.31.17c1.283.698 2.686-.705 1.987-1.987l-.169-.311a1.464 1.464 0 0 1 .872-2.105l.34-.1c1.4-.413 1.4-2.397 0-2.81l-.34-.1a1.464 1.464 0 0 1-.872-2.105l.17-.31c.698-1.283-.705-2.686-1.987-1.987l-.311.169a1.464 1.464 0 0 1-2.105-.872zM8 10.93a2.929 2.929 0 1 1 0-5.86 2.929 2.929 0 0 1 0 5.858z"/>
                    </svg>
                  </Link>
                </div>

                {/* Mobile-only actions relocated from Navbar */}
                <div className={styles.mobileOnlyActions}>
                   <Link href="/billing" className={styles.premiumDrawerBtn} onClick={() => setShowProfilePanel(false)}>
                      GO PREMIUM
                   </Link>
                   <Link href="/upload" className={styles.drawerLink} onClick={() => setShowProfilePanel(false)}>
                      <UploadIcon size={20} /> Upload Content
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
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
                    <path d="M8 16a2 2 0 0 0 2-2H6a2 2 0 0 0 2 2m.995-14.901a1 1 0 1 0-1.99 0A5 5 0 0 0 3 6c0 1.098-.5 6-2 7h14c-1.5-1-2-5.902-2-7 0-2.42-1.72-4.44-4.005-4.901"/>
                  </svg> Notifications
                </button>
                <Link href="/billing" className={styles.drawerLink} onClick={() => setShowProfilePanel(false)}><CreditCard size={20} /> Billing & Premium</Link>
                <button className={styles.drawerLink}><Shield size={20} /> Privacy & Safety</button>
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

      {/* Realtime Toast Notification */}
      {toast && (
        <div className={styles.notificationToast}>
          <div className={styles.toastIcon}>
            {toast.type === 'like' ? <TrendingIcon size={16} /> : <Search size={16} />}
          </div>
          <div className={styles.toastContent}>
            <p>{toast.message}</p>
          </div>
          <button 
            onClick={() => setToast(null)} 
            className={styles.toastClose}
            aria-label="Close notification"
            title="Close notification"
          >
            <X size={14} />
          </button>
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
