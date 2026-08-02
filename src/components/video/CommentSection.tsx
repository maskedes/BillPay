"use client";

import { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { Send, Trash2, Reply, ChevronDown, ChevronUp, CheckCircle2 } from 'lucide-react';
import styles from './CommentSection.module.css';

interface Comment {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  parent_id: string | null;
  profiles: {
    username: string | null;
    avatar_url: string | null;
    is_verified: boolean;
  };
}

interface CommentSectionProps {
  videoId: string;
}

export default function CommentSection({ videoId }: CommentSectionProps) {
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [showSection, setShowSection] = useState(false);
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [expandedReplies, setExpandedReplies] = useState<Set<string>>(new Set());

  // Listen for toggle from the action bar button
  useEffect(() => {
    const handleToggle = () => setShowSection(prev => !prev);
    window.addEventListener('toggle-comment-input', handleToggle);
    return () => window.removeEventListener('toggle-comment-input', handleToggle);
  }, []);

  // Auto-focus main input when section opens
  useEffect(() => {
    if (showSection) {
      setTimeout(() => {
        const input = document.getElementById('comment-input');
        if (input) {
          input.scrollIntoView({ behavior: 'smooth', block: 'center' });
          input.focus();
        }
      }, 150);
    }
  }, [showSection]);

  // Load data + realtime
  useEffect(() => {
    fetchComments();
    checkUser();

    const channel = supabase
      .channel(`comments-${videoId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'comments', filter: `video_id=eq.${videoId}` },
        (payload) => fetchCommentDetails(payload.new.id)
      )
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'comments', filter: `video_id=eq.${videoId}` },
        (payload) => setComments(prev => prev.filter(c => c.id !== payload.old.id))
      )
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [videoId]);

  const checkUser = async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) setUserId(user.id);
  };

  const fetchComments = async () => {
    const { data, error } = await supabase
      .from('comments')
      .select('*, profiles:user_id (username, avatar_url, is_verified)')
      .eq('video_id', videoId)
      .order('created_at', { ascending: true });

    if (!error && data) setComments(data as Comment[]);
    setLoading(false);
  };

  const fetchCommentDetails = async (commentId: string) => {
    const { data, error } = await supabase
      .from('comments')
      .select('*, profiles:user_id (username, avatar_url, is_verified)')
      .eq('id', commentId)
      .single();

    if (!error && data) {
      setComments(prev => [...prev, data as Comment]);
    }
  };

  // Post a top-level comment
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newComment.trim() || !userId) return;

    const { error } = await supabase.from('comments').insert({
      video_id: videoId,
      user_id: userId,
      content: newComment.trim(),
      parent_id: null
    });

    if (error) alert("Error posting comment");
    else setNewComment('');
  };

  // Post a reply
  const handleReply = async (parentId: string) => {
    if (!replyText.trim() || !userId) return;

    const { error } = await supabase.from('comments').insert({
      video_id: videoId,
      user_id: userId,
      content: replyText.trim(),
      parent_id: parentId
    });

    if (error) alert("Error posting reply");
    else {
      setReplyText('');
      setReplyingTo(null);
      // Auto-expand replies for this parent
      setExpandedReplies(prev => new Set(prev).add(parentId));
    }
  };

  const handleDelete = async (commentId: string) => {
    const { error } = await supabase.from('comments').delete().eq('id', commentId);
    if (error) alert("Error deleting comment");
  };

  const toggleReplies = (commentId: string) => {
    setExpandedReplies(prev => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  // Separate top-level comments from replies
  const topComments = comments.filter(c => !c.parent_id);
  const getReplies = (parentId: string) => comments.filter(c => c.parent_id === parentId);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 7) return `${days}d ago`;
    return new Date(dateStr).toLocaleDateString();
  };

  // Render a single comment (used for both top-level and replies)
  const renderComment = (comment: Comment, isReply = false) => (
    <div key={comment.id} className={`${styles.commentItem} ${isReply ? styles.replyItem : ''}`}>
      <div className={styles.commentAvatar}>
        {comment.profiles?.avatar_url ? (
          <img src={comment.profiles.avatar_url} alt="Avatar" className={styles.avatarImg} />
        ) : (
          <div className={styles.avatarPlaceholder}>
            {(comment.profiles?.username || 'U').charAt(0).toUpperCase()}
          </div>
        )}
        {comment.profiles?.is_verified && (
          <div className={styles.verifiedBadge}>
            <CheckCircle2 size={10} fill="var(--accent)" color="white" />
          </div>
        )}
      </div>
      <div className={styles.commentBody}>
        <div className={styles.commentHeader}>
          <span className={styles.username}>{comment.profiles?.username || 'User'}</span>
          <span className={styles.date}>{timeAgo(comment.created_at)}</span>
        </div>
        <p className={styles.content}>{comment.content}</p>

        {/* Action row: Reply + Delete */}
        <div className={styles.commentActions}>
          {userId && !isReply && (
            <button
              className={styles.replyBtn}
              onClick={() => setReplyingTo(replyingTo === comment.id ? null : comment.id)}
            >
              <Reply size={14} /> Reply
            </button>
          )}
          {userId === comment.user_id && (
            <button className={styles.deleteBtn} onClick={() => handleDelete(comment.id)} title="Delete">
              <Trash2 size={14} />
            </button>
          )}
        </div>

        {/* Reply input for this comment */}
        {replyingTo === comment.id && (
          <div className={styles.replyForm}>
            <input
              type="text"
              className={styles.replyInput}
              placeholder={`Reply to ${comment.profiles?.username || 'User'}...`}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') handleReply(comment.id); }}
            />
            <button
              className={styles.replySendBtn}
              onClick={() => handleReply(comment.id)}
              disabled={!replyText.trim()}
              title="Send reply"
              aria-label="Send reply"
            >
              <Send size={14} />
            </button>
          </div>
        )}

        {/* Show/hide replies toggle */}
        {!isReply && getReplies(comment.id).length > 0 && (
          <button className={styles.toggleRepliesBtn} onClick={() => toggleReplies(comment.id)}>
            {expandedReplies.has(comment.id) ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {getReplies(comment.id).length} {getReplies(comment.id).length === 1 ? 'reply' : 'replies'}
          </button>
        )}

        {/* Nested replies */}
        {!isReply && expandedReplies.has(comment.id) && (
          <div className={styles.repliesContainer}>
            {getReplies(comment.id).map(reply => renderComment(reply, true))}
          </div>
        )}
      </div>
    </div>
  );

  // Render nothing when collapsed — only the Comment button in ActionButtons can open it
  if (!showSection) return null;

  return (
    <div className={styles.container}>
      {/* Header — acts as toggle to close */}
      <h3 className={styles.title} onClick={() => setShowSection(false)} style={{ cursor: 'pointer' }}>
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" viewBox="0 0 16 16">
          <path d="M8 15c4.418 0 8-3.134 8-7s-3.582-7-8-7-8 3.134-8 7c0 1.76.743 3.37 1.97 4.6-.097 1.016-.417 2.13-.771 2.966-.079.186.074.394.273.362 2.256-.37 3.597-.938 4.18-1.234A9 9 0 0 0 8 15"/>
        </svg>
        <span>Comments ({comments.length})</span>
        <ChevronUp size={18} />
      </h3>

      <div className={styles.sectionBody}>
        {/* Comment input */}
        {userId ? (
          <form onSubmit={handleSubmit} className={styles.commentForm}>
            <input
              id="comment-input"
              type="text"
              placeholder="Add a comment..."
              className={styles.input}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              autoFocus
            />
            <button
              type="submit"
              className={styles.sendBtn}
              disabled={!newComment.trim()}
              title="Send comment"
              aria-label="Send comment"
            >
              <Send size={18} />
            </button>
          </form>
        ) : (
          <p className={styles.loginHint}>Please login to post a comment.</p>
        )}

        {/* Comment list */}
        <div className={styles.commentList}>
          {topComments.map(comment => renderComment(comment))}
          {topComments.length === 0 && !loading && (
            <div className={styles.emptyState}>No comments yet. Be the first to share your thoughts!</div>
          )}
        </div>
      </div>
    </div>
  );
}
