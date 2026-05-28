"use client";

import React from 'react';
import Link from 'next/link';
import { ShieldCheck, ChevronRight, Phone, Bell, Settings } from 'lucide-react';
import styles from './AccountSettingsCard.module.css';

interface AccountSettingsCardProps {
  username: string;
  isVerified?: boolean;
  hasPhoneVerified?: boolean;
}

const AccountSettingsCard = ({ username, isVerified, hasPhoneVerified }: AccountSettingsCardProps) => {
  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.titleGroup}>
          <ShieldCheck className={styles.icon} size={20} />
          <h3>Account Security</h3>
        </div>
        <Link href="/settings" className={styles.settingsLink} title="Go to settings" aria-label="Go to settings">
          <Settings size={18} />
        </Link>
      </div>

      <div className={styles.content}>
        <div className={styles.statusRow}>
          <div className={styles.statusInfo}>
             <Phone size={16} className={hasPhoneVerified ? styles.success : styles.pending} />
             <span>Phone Verification</span>
          </div>
          <span className={hasPhoneVerified ? styles.badgeSuccess : styles.badgePending}>
            {hasPhoneVerified ? 'Verified' : 'Action Required'}
          </span>
        </div>

        <div className={styles.statusRow}>
          <div className={styles.statusInfo}>
             <ShieldCheck size={16} className={isVerified ? styles.success : styles.pending} />
             <span>Identity Status</span>
          </div>
          <span className={isVerified ? styles.badgeSuccess : styles.badgePending}>
            {isVerified ? 'Verified' : 'Unverified'}
          </span>
        </div>
      </div>

      <Link href="/settings" className={styles.footerLink}>
        <span>Manage detailed settings</span>
        <ChevronRight size={16} />
      </Link>
    </div>
  );
};

export default AccountSettingsCard;
