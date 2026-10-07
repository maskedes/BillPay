"use client";

export const dynamic = 'force-dynamic';

import Navbar from '@/components/layout/Navbar';
import styles from './Upload.module.css';
import { Shield, Zap, Globe } from 'lucide-react';
import UploadIcon from '@/components/icons/UploadIcon';
import Link from 'next/link';

export default function UploadPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.container}>
        <div className={styles.heroSection}>
          <div className={styles.iconCircle}>
            <UploadIcon size={48} />
          </div>
          <h1>Creator Content Studio</h1>
          <p>Share your creative vision with millions of viewers. Our platform is expanding!</p>
        </div>

        <div className={styles.grid}>
          <div className={styles.featureCard}>
            <Shield className={styles.featureIcon} />
            <h3>Secure Uploads</h3>
            <p>Your content is protected with industry-standard encryption and safety protocols.</p>
          </div>
          <div className={styles.featureCard}>
            <Zap className={styles.featureIcon} />
            <h3>Fast Encoding</h3>
            <p>We process your videos in 4K resolution across multiple formats automatically.</p>
          </div>
          <div className={styles.featureCard}>
            <Globe className={styles.featureIcon} />
            <h3>Global Reach</h3>
            <p>Monetize your content across 120+ countries with local payment support.</p>
          </div>
        </div>

        <div className={styles.actionArea}>
          <h2>Ready to start?</h2>
          <p>The Creator Studio is currently bridging with our core platform. Click below to continue.</p>
          <a href="/" className={styles.mainBtn}>
            Return to Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
