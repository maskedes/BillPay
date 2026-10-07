"use client";

import { useState, useEffect, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import styles from './SaveToPlaylistButton.module.css';

interface Playlist {
  id: string;
  name: string;
  item_count: number;
}

interface SaveToPlaylistButtonProps {
  videoId: string;
}

export default function SaveToPlaylistButton({ videoId }: SaveToPlaylistButtonProps) {
  const [open, setOpen] = useState(false);
  const [playlists, setPlaylists] = useState<Playlist[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState<string | null>(null);
  const [saved, setSaved] = useState<string[]>([]);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [user, setUser] = useState<any>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    checkUser();
  }, []);

  useEffect(() => {
    if (open && user) fetchPlaylists();
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  const fetchPlaylists = async () => {
    setLoading(true);
    const { data } = await supabase
      .from('playlists')
      .select('id, name, item_count')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false });

    if (data) {
      setPlaylists(data);
      // Check which playlists already have this video
      const { data: items } = await supabase
        .from('playlist_items')
        .select('playlist_id')
        .eq('video_id', videoId)
        .in('playlist_id', data.map(p => p.id));
      if (items) setSaved(items.map(i => i.playlist_id));
    }
    setLoading(false);
  };

  const togglePlaylist = async (playlistId: string) => {
    setSaving(playlistId);
    const isSaved = saved.includes(playlistId);

    if (isSaved) {
      await supabase
        .from('playlist_items')
        .delete()
        .eq('playlist_id', playlistId)
        .eq('video_id', videoId);
      setSaved(prev => prev.filter(id => id !== playlistId));
      setPlaylists(prev => prev.map(p => p.id === playlistId ? { ...p, item_count: Math.max(0, p.item_count - 1) } : p));
    } else {
      await supabase
        .from('playlist_items')
        .insert({ playlist_id: playlistId, video_id: videoId });
      setSaved(prev => [...prev, playlistId]);
      setPlaylists(prev => prev.map(p => p.id === playlistId ? { ...p, item_count: p.item_count + 1 } : p));
    }
    setSaving(null);
  };

  const createPlaylist = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    const { data } = await supabase
      .from('playlists')
      .insert({ user_id: user.id, name: newName.trim(), is_public: true })
      .select('id, name, item_count')
      .single();

    if (data) {
      setPlaylists(prev => [data, ...playlists]);
      // Auto-add video to new playlist
      await supabase.from('playlist_items').insert({ playlist_id: data.id, video_id: videoId });
      setSaved(prev => [...prev, data.id]);
      setNewName('');
    }
    setCreating(false);
  };

  if (!user) {
    return (
      <button
        className={styles.triggerBtn}
        onClick={() => window.dispatchEvent(new Event('auth-required'))}
        aria-label="Save to playlist"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M0 0h24v24H0z" fill="none" />
          <path fill="currentColor" fillRule="evenodd" d="M2.25 6A.75.75 0 0 1 3 5.25h18a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 6m0 4A.75.75 0 0 1 3 9.25h18a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75m0 4a.75.75 0 0 1 .75-.75h8a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75m0 4a.75.75 0 0 1 .75-.75h8a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75" clipRule="evenodd" />
          <path fill="currentColor" d="M18.875 14.118c1.654.955 2.48 1.433 2.602 2.121a1.5 1.5 0 0 1 0 .521c-.121.69-.948 1.167-2.602 2.122s-2.48 1.432-3.138 1.193a1.5 1.5 0 0 1-.451-.26c-.536-.45-.536-1.405-.536-3.315s0-2.864.536-3.314c.134-.113.287-.2.451-.26c.657-.24 1.484.238 3.138 1.192" />
        </svg>
        <span>Save</span>
      </button>
    );
  }

  return (
    <div className={styles.wrapper} ref={panelRef}>
      <button
        className={`${styles.triggerBtn} ${saved.length > 0 ? styles.hasSaved : ''}`}
        onClick={() => setOpen(!open)}
        aria-label="Save to playlist"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none">
          <path d="M0 0h24v24H0z" fill="none" />
          <path fill="currentColor" fillRule="evenodd" d="M2.25 6A.75.75 0 0 1 3 5.25h18a.75.75 0 0 1 0 1.5H3A.75.75 0 0 1 2.25 6m0 4A.75.75 0 0 1 3 9.25h18a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75m0 4a.75.75 0 0 1 .75-.75h8a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75m0 4a.75.75 0 0 1 .75-.75h8a.75.75 0 0 1 0 1.5H3a.75.75 0 0 1-.75-.75" clipRule="evenodd" />
          <path fill="currentColor" d="M18.875 14.118c1.654.955 2.48 1.433 2.602 2.121a1.5 1.5 0 0 1 0 .521c-.121.69-.948 1.167-2.602 2.122s-2.48 1.432-3.138 1.193a1.5 1.5 0 0 1-.451-.26c-.536-.45-.536-1.405-.536-3.315s0-2.864.536-3.314c.134-.113.287-.2.451-.26c.657-.24 1.484.238 3.138 1.192" />
        </svg>
        <span>Save</span>
      </button>

      {open && (
        <div className={styles.panel}>
          <div className={styles.panelHeader}>Save to Playlist</div>

          {loading ? (
            <div className={styles.panelEmpty}>Loading...</div>
          ) : playlists.length === 0 ? (
            <div className={styles.panelEmpty}>No playlists yet. Create one below.</div>
          ) : (
            <div className={styles.playlistList}>
              {playlists.map(pl => {
                const isSaved = saved.includes(pl.id);
                return (
                  <button
                    key={pl.id}
                    className={`${styles.playlistItem} ${isSaved ? styles.playlistItemActive : ''}`}
                    onClick={() => togglePlaylist(pl.id)}
                    disabled={saving === pl.id}
                  >
                    <span className={styles.playlistName}>{pl.name}</span>
                    <span className={styles.playlistCount}>{pl.item_count}</span>
                    {isSaved && (
                      <svg className={styles.checkIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className={styles.createRow}>
            <input
              type="text"
              placeholder="New playlist name..."
              value={newName}
              onChange={e => setNewName(e.target.value)}
              className={styles.createInput}
              onKeyDown={e => e.key === 'Enter' && createPlaylist()}
            />
            <button
              className={styles.createBtn}
              onClick={createPlaylist}
              disabled={!newName.trim() || creating}
            >
              {creating ? '...' : '+'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
