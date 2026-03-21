"use client";

import { Home } from 'lucide-react';
import Link from 'next/link';
import styles from './Sidebar.module.css';

export default function Sidebar() {
  return (
    <aside className={styles.sidebar}>
      <div className={styles.section}>
        <Link href="/" className={`${styles.item} ${styles.active}`}>
          <Home size={20} />
          <span>Home</span>
        </Link>
      </div>
    </aside>
  );
}
