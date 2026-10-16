import React from 'react';
import Link from 'next/link';
import GlobeIcon from '@/components/icons/GlobeIcon';
import AboutIcon from '@/components/icons/AboutIcon';
import HelpIcon from '@/components/icons/HelpIcon';
import FaqIcon from '@/components/icons/FaqIcon';
import RtaIcon from '@/components/icons/RtaIcon';
import TermsIcon from '@/components/icons/TermsIcon';
import PrivacyIcon from '@/components/icons/PrivacyIcon';
import CookiesIcon from '@/components/icons/CookiesIcon';
import BillingIcon from '@/components/icons/BillingIcon';
import ContactIcon from '@/components/icons/ContactIcon';
import LiveStreamIcon from '@/components/icons/LiveStreamIcon';
import styles from './Footer.module.css';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className={styles.footer}>
      <div className={styles.container}>
        <div className={styles.grid}>
          <div className={styles.column}>
            <div className={styles.logoContainer}>
              <img src="/logo.png" alt="Lumina Logo" className={styles.logoImage} width={50} height={50} />
              <span className={styles.logoText}>Lumina Pornz</span>
            </div>
            <p className={styles.tagline}>Porn Entertainment.</p>
            <div className={styles.rtaLabel}>
              <RtaIcon size={24} className={styles.rtaIcon} />
              <div>
                <span className={styles.rtaBadge}>RTA Rated</span>
                <p className={styles.rtaText}>
                  Restricted to Adults. Parents, find content blocking info 
                  <a href="https://www.rtalabel.org" target="_blank" rel="noopener noreferrer"> RTA content rating policy</a>.
                </p>
              </div>
            </div>
          </div>

          <div className={styles.column}>
            <h4>Platform</h4>
            <Link href="/about">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <AboutIcon size={16} />
                About Us
              </span>
            </Link>
            <Link href="/terms">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <TermsIcon size={16} />
                Terms of Service
              </span>
            </Link>
            <Link href="/privacy">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <PrivacyIcon size={16} />
                Privacy Policy
              </span>
            </Link>
            <Link href="/cookies">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <CookiesIcon size={16} />
                Cookie Policy
              </span>
            </Link>
            <Link href="/countries">Countries We Serve</Link>
          </div>

          <div className={styles.column}>
            <h4>Support</h4>
            <Link href="/help">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <HelpIcon size={16} />
                Help Center
              </span>
            </Link>
            <Link href="/faq">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <FaqIcon size={16} />
                FAQ
              </span>
            </Link>
            <Link href="/billing">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <BillingIcon size={16} />
                Premium & Billing
              </span>
            </Link>
            <Link href="/contact">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <ContactIcon size={16} />
                Contact Us
              </span>
            </Link>
          </div>

          <div className={styles.column}>
            <h4>Explore</h4>
            <Link href="/models">Models & Creators</Link>
            <Link href="/live">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <LiveStreamIcon size={16} />
                Live Streaming
              </span>
            </Link>
            <a href="https://e-porn-dashboard.vercel.app" target="_blank" rel="noopener noreferrer">Creator Studio</a>
            <a href="https://bsky.app/profile/lumina.qd.je" target="_blank" rel="me noopener noreferrer">Bluesky</a>
            <a href="https://t.me/Luminapornz" target="_blank" rel="me noopener noreferrer">Telegram</a>
          </div>

          <div className={styles.column}>
            <h4>Global</h4>
            <Link href="/countries">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <GlobeIcon size={16} />
                Countries We Serve
              </span>
            </Link>
            <Link href="/contact">
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                <ContactIcon size={16} />
                Local Support
              </span>
            </Link>
          </div>
        </div>

        <div className={styles.bottom}>
          <p>© {currentYear} Lumina Pornz. All rights reserved.</p>
          <div className={styles.bottomLinks}>
            <div className={styles.metaItem}>
            </div>
            <div className={styles.metaItem}>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
