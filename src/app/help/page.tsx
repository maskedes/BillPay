import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export const metadata: Metadata = {
  title: 'Help Center',
  description: 'Help center for Lumina Pornz — find answers to common questions about accounts, billing, live streaming and safe usage.',
  keywords: ['lumina help', 'faq', 'support center', 'account help', 'billing help'],
  alternates: { canonical: 'https://lumina.qd.je/help' },
};

export default function HelpPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: 'var(--accent, #e63461)' }}>Help Center</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Need help with Lumina Pornz? Check our FAQ or contact us.</p>
        <section style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--accent, #e63461)' }}>Account</h2>
          <p>Account help, sign-in issues and username changes — contact support@lumina.qd.je.</p>
        </section>
        <section style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--accent, #e63461)' }}>Billing</h2>
          <p>Payment issues, subscriptions and refunds — billing@lumina.qd.je.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
