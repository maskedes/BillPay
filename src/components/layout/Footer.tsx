import React from 'react';
import Link from 'next/link';
import { Shield, Smartphone, Globe, Info } from 'lucide-react';
import styles from './Footer.module.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.grid}>
          <div className={styles.column}>
            <h3 className={styles.logo}>Lumina</h3>
            <p className={styles.tagline}>Porn Entertainment.</p>
            <div className={styles.rtaLabel}>
              <Shield size={20} className={styles.rtaIcon} />
              <div>
                <span className={styles.rtaBadge}>RTA Rated</span>
                <p className={styles.rtaText}>
                  Restricted to Adults. Parents, find content blocking info 
                  <a href="https://www.rtalabel.org" target="_blank" rel="noopener noreferrer"> here</a>.
                </p>
              </div>
            </div>
          </div>

          <div className={styles.column}>
            <h4>Platform</h4>
            <Link href="/about">About Us</Link>
            <Link href="/terms">Terms of Service</Link>
            <Link href="/privacy">Privacy Policy</Link>
            <Link href="/cookies">Cookie Policy</Link>
          </div>

          <div className={styles.column}>
            <h4>Support</h4>
            <Link href="/help">Help Center</Link>
            <Link href="/billing">Premium & Billing</Link>
            <Link href="/safety">Safety Center</Link>
            <Link href="/contact">Contact Us</Link>
          </div>

          <div className={styles.column}>
            <h4>Explore</h4>
            <Link href="/models">Models & Creators</Link>
            <Link href="/live">Live Streaming</Link>
            <Link href="/upload">Creator Studio</Link>
            <Link href="/api">Official API</Link>
          </div>
        </div>

        <div className={styles.bottom}>
          <p>© {currentYear} Lumina Platform. All rights reserved.</p>
          <div className={styles.bottomLinks}>
            <div className={styles.metaItem}>
              <Smartphone size={14} /> Android App
            </div>
            <div className={styles.metaItem}>
              <Globe size={14} /> Global Server (v1.0.4)
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
