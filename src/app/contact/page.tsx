'use client';

import React, { useState } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

const DEPARTMENTS = [
  { key: 'support', label: 'Support & Help', email: 'support@lumina.qd.je', desc: 'General inquiries or technical troubleshooting.' },
  { key: 'billing', label: 'Billing Inquiries', email: 'billing@lumina.qd.je', desc: 'Questions regarding payments, refunds, or Premium.' },
  { key: 'creators', label: 'Creator Relations', email: 'creators@lumina.qd.je', desc: 'Become a model or join the Lumina Creator Studio.' },
  { key: 'safety', label: 'Report a Safety Issue', email: 'safety@lumina.qd.je', desc: 'Report inappropriate or non-consensual content.' },
] as const;

export default function ContactPage() {
  const [selectedDept, setSelectedDept] = useState('support');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) return;
    setStatus('sending');
    try {
      const res = await fetch('/api/send-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: DEPARTMENTS.find(d => d.key === selectedDept)?.email || 'support@lumina.qd.je',
          subject: `[${selectedDept.toUpperCase()}] Message from ${name}`,
          replyTo: email,
          template: 'contact',
          selectedDept,
          contactName: name,
          contactEmail: email,
          message,
        }),
      });
      if (res.ok) { setStatus('sent'); setName(''); setEmail(''); setMessage(''); }
      else { setStatus('error'); }
    } catch { setStatus('error'); }
  };

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: 'var(--accent, #e63461)' }}>Contact Lumina</h1>
        <p style={{ marginBottom: '40px', fontSize: '1.25rem' }}>
          Have questions or need support? Our team is available 24/7 to help you with your account, billing, or creator inquiries.
        </p>

        {/* Department list */}
        <div style={{ marginBottom: '48px' }}>
          {DEPARTMENTS.map(d => (
            <div
              key={d.key}
              onClick={() => setSelectedDept(d.key)}
              style={{
                padding: '16px 0', cursor: 'pointer',
                borderBottom: '1px solid var(--glass-border)',
                background: 'transparent',
                transition: 'all 0.2s ease',
              }}
            >
              <h2 style={{ fontSize: '1.1rem', marginBottom: '4px', color: 'var(--accent, #e63461)' }}>{d.label}</h2>
              <p style={{ fontSize: '0.85rem', marginBottom: '6px', color: 'var(--text-secondary)' }}>{d.desc}</p>
              <a
                href={`mailto:${d.email}?subject=${encodeURIComponent(`[${d.key.toUpperCase()}] Inquiry`)}`}
                onClick={(e) => e.stopPropagation()}
                style={{
                  fontSize: '0.95rem', fontWeight: 600, color: 'var(--accent, #e63461)',
                  textDecoration: 'underline', textDecorationStyle: 'dotted',
                  textUnderlineOffset: '3px',
                }}
              >
                {d.email}
              </a>
            </div>
          ))}
        </div>

        {/* Contact form */}
        <form onSubmit={handleSubmit} style={{ background: 'var(--bg-card)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '32px' }}>
          <h2 style={{ fontSize: '1.3rem', marginBottom: '20px', color: 'var(--text-primary)' }}>
            Send a message to <span style={{ color: 'var(--accent)' }}>{DEPARTMENTS.find(d => d.key === selectedDept)?.email}</span>
          </h2>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>Your Name</label>
            <input
              type="text" value={name} onChange={e => setName(e.target.value)} required
              placeholder="Enter your name"
              style={{ width: '100%', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--glass-border)', background: 'var(--glass)', color: 'var(--text-primary)', fontSize: '0.95rem', outline: 'none' }}
            />
          </div>
          <div style={{ marginBottom: '16px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>Your Email</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)} required
              placeholder="you@example.com"
              style={{ width: '100%', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--glass-border)', background: 'var(--glass)', color: 'var(--text-primary)', fontSize: '0.95rem', outline: 'none' }}
            />
          </div>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, marginBottom: '6px', color: 'var(--text-secondary)' }}>Message</label>
            <textarea
              value={message} onChange={e => setMessage(e.target.value)} required rows={5}
              placeholder="How can we help you?"
              style={{ width: '100%', padding: '12px 14px', borderRadius: '10px', border: '1px solid var(--glass-border)', background: 'var(--glass)', color: 'var(--text-primary)', fontSize: '0.95rem', outline: 'none', resize: 'vertical' }}
            />
          </div>
          <button
            type="submit" disabled={status === 'sending' || status === 'sent'}
            style={{
              padding: '12px 32px', borderRadius: '10px', border: 'none', fontWeight: 700, fontSize: '0.95rem', cursor: status === 'sending' ? 'wait' : 'pointer',
              background: status === 'sent' ? '#22c55e' : 'var(--accent, #e63461)', color: '#fff',
              opacity: status === 'sending' ? 0.7 : 1, transition: 'all 0.2s ease',
            }}
          >
            {status === 'sending' ? 'Sending...' : status === 'sent' ? 'Message Sent!' : status === 'error' ? 'Failed — Try Again' : 'Send Message'}
          </button>
          {status === 'error' && <p style={{ marginTop: '12px', color: '#ff5577', fontSize: '0.85rem' }}>Something went wrong. Please try again or email us directly.</p>}
        </form>
      </main>
      <Footer />
    </div>
  );
}
