"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home,
  Compass,
  Bell,
  CreditCard,
  Settings,
  Upload,
  User,
  TrendingUp,
  Radio,
} from 'lucide-react';
import styles from './Sidebar.module.css';

interface SidebarProps {
  'aria-label'?: string;
}

const navItems = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/?sortBy=newest', label: 'Trending', icon: TrendingUp },
  { href: '/live', label: 'Live', icon: Radio },
  { divider: true },
  { section: 'Creator' },
  { href: 'https://e-porn-dashboard.vercel.app', label: 'Creator Studio', icon: Upload },
];

export default function Sidebar(props: SidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/' && !href.includes('sortBy');
    return pathname.startsWith(href.split('?')[0]);
  };

  return (
    <aside className={styles.sidebar} aria-label={props['aria-label'] || 'Sidebar Navigation'}>
      {navItems.map((item, i) => {
        if ('divider' in item) {
          return <div key={`div-${i}`} className={styles.divider} />;
        }

        if ('section' in item) {
          return (
            <div key={`sec-${i}`} className={styles.sectionLabel}>
              {item.section}
            </div>
          );
        }

        const Icon = item.icon!;
        const active = isActive(item.href!);

        return (
          <Link
            key={item.href}
            href={item.href!}
            className={`${styles.navItem} ${active ? styles.navItemActive : ''}`}
            title={item.label}
          >
            <Icon size={20} />
            <span className={styles.navItemLabel}>{item.label}</span>
          </Link>
        );
      })}
    </aside>
  );
}
