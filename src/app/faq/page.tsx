import type { Metadata } from 'next';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export const metadata: Metadata = {
  title: 'FAQ',
  description: 'Frequently asked questions about Lumina Pornz — accounts, billing, content, privacy and safety.',
  keywords: ['lumina faq', 'frequently asked questions', 'account faq', 'billing faq'],
  alternates: { canonical: 'https://lumina.qd.je/faq' },
};

export default function FaqPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: 'var(--accent, #e63461)' }}>Frequently Asked Questions</h1>
        <section style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--accent, #e63461)' }}>Is Lumina Pornz 18+ only?</h2>
          <p>Yes, you must be at least 18 years old to use Lumina Pornz. Age verification is in place.</p>
        </section>
        <section style={{ marginBottom: '24px' }}>
          <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: 'var(--accent, #e63461)' }}>Do you offer refunds?</h2>
          <p>Refund policy details are handled per case. Contact billing@lumina.qd.je for assistance.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
