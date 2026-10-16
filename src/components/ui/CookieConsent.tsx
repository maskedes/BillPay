"use client";

import { useState, useEffect } from 'react';
import Link from 'next/link';
import styles from './CookieConsent.module.css';

type ConsentChoice = 'accepted' | 'essential' | null;

export default function CookieConsent() {
  const [show, setShow] = useState(false);
  const [choice, setChoice] = useState<ConsentChoice>(null);

  useEffect(() => {
    const stored = localStorage.getItem('cookie-consent');
    if (!stored) {
      setShow(true);
    } else {
      setChoice(stored as ConsentChoice);
    }
  }, []);

  const handleAcceptAll = () => {
    localStorage.setItem('cookie-consent', 'accepted');
    setChoice('accepted');
    setShow(false);
    window.dispatchEvent(new CustomEvent('cookie-consent-change', { detail: 'accepted' }));
  };

  const handleEssentialOnly = () => {
    localStorage.setItem('cookie-consent', 'essential');
    setChoice('essential');
    setShow(false);
    window.dispatchEvent(new CustomEvent('cookie-consent-change', { detail: 'essential' }));
  };

  if (!show) return null;

  return (
    <div className={styles.banner} role="dialog" aria-label="Cookie consent">
      <div className={styles.content}>
        <div className={styles.textSection}>
          <h3 className={styles.title}>🍪 Cookie Consent</h3>
          <p className={styles.description}>
            We use cookies to enhance your experience, analyse traffic, and serve personalised 
            content. You can choose which cookies to allow.{' '}
            <Link href="/cookies" className={styles.link}>Read our Cookie Policy</Link>
          </p>
        </div>
        <div className={styles.actions}>
          <button className={styles.acceptBtn} onClick={handleAcceptAll}>
            Accept All
          </button>
          <button className={styles.essentialBtn} onClick={handleEssentialOnly}>
            Essential Only
          </button>
        </div>
      </div>
    </div>
  );
}
