"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import { Bell, User, Play, Heart, MessageSquare, CheckCircle } from 'lucide-react';
import styles from './Notifications.module.css';
import Link from 'next/link';

interface Notification {
  id: string;
  type: string;
  read: boolean;
  created_at: string;
  actor_id: string;
  video_id: string;
  profiles: {
    username: string;
    avatar_url: string;
  };
  videos?: {
    caption: string;
    thumbnail_url: string;
  };
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchNotifications();

    // Set up realtime subscription
    const channel = supabase
      .channel('realtime_notifications')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
        },
        async (payload) => {
          const { data: { user } } = await supabase.auth.getUser();
          if (payload.new.user_id === user?.id) {
            handleNewNotification(payload.new as Notification);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchNotifications = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data, error } = await supabase
      .from('notifications')
      .select(`
        *,
        profiles!actor_id (username, avatar_url),
        videos!video_id (caption, thumbnail_url)
      `)
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });
    
    if (error) {
      console.error("Notifications fetch error:", error);
    } else if (data) {
      setNotifications(data as unknown as Notification[]);
    }
    setLoading(false);
  };

  const handleNewNotification = async (newNotif: Notification) => {
    // Fetch actor details for the new notification
    const { data: actorData } = await supabase
      .from('profiles')
      .select('username, avatar_url')
      .eq('id', newNotif.actor_id)
      .single();

    const fullyFormedNotif = {
      ...newNotif,
      profiles: actorData
    };

    setNotifications(prev => [fullyFormedNotif as Notification, ...prev]);
  };

  const markAllAsRead = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    await supabase
      .from('notifications')
      .update({ read: true })
      .eq('user_id', user.id);

    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'view': return <Play size={18} className={styles.viewIcon} />;
      case 'like': return <Heart size={18} className={styles.likeIcon} />;
      case 'follow': return <User size={18} className={styles.followIcon} />;
      case 'comment': return <MessageSquare size={18} className={styles.commentIcon} />;
      default: return <Bell size={18} />;
    }
  };

  const getMessage = (notif: Notification) => {
    const actor = notif.profiles?.username || 'Someone';
    switch (notif.type) {
      case 'view': return `watched your video "${notif.videos?.caption || 'Untitled'}"`;
      case 'like': return `liked your video "${notif.videos?.caption || 'Untitled'}"`;
      case 'follow': return `started following you`;
      case 'comment': return `commented on your video`;
      default: return `sent you a notification`;
    }
  };

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.main}>
        <Sidebar aria-label="Main Sidebar" />
        <div className={styles.container}>
          <div className={styles.header}>
            <div className={styles.titleRow}>
              <h1>Notifications</h1>
              <button onClick={markAllAsRead} className={styles.markReadBtn}>
                <CheckCircle size={16} /> Mark all read
              </button>
            </div>
          </div>

          <div className={styles.list}>
            {loading ? (
              <div className={styles.empty}>Loading...</div>
            ) : notifications.length > 0 ? (
              notifications.map(notif => (
                <div key={notif.id} className={`${styles.item} ${notif.read ? '' : styles.unread}`}>
                  <div className={styles.actorAvatar}>
                    {notif.profiles?.avatar_url ? (
                      <img src={notif.profiles.avatar_url} alt={notif.profiles.username} />
                    ) : (
                      <div className={styles.placeholderAvatar}>{notif.profiles?.username?.charAt(0) || 'U'}</div>
                    )}
                    <div className={styles.typeIconBadge}>{getIcon(notif.type)}</div>
                  </div>
                  
                  <div className={styles.content}>
                    <p>
                      <strong>{notif.profiles?.username || 'Someone'}</strong> {getMessage(notif)}
                    </p>
                    <span className={styles.time}>{new Date(notif.created_at).toLocaleString()}</span>
                  </div>

                  {notif.videos?.thumbnail_url && (
                    <div className={styles.videoThumbnail}>
                      <img src={notif.videos.thumbnail_url} alt="Video" />
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className={styles.empty}>
                <Bell size={48} />
                <p>No notifications yet</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
