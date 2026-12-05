import React from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export const metadata = {
  title: 'Terms of Service',
  description: 'The Terms of Service for Lumina Pornz. Review the rules for using our adult streaming platform, content ownership, billing and user conduct (18+ only).',
  keywords: ['terms of service', 'lumina terms', 'user agreement', 'adult platform rules'],
  alternates: { canonical: 'https://lumina.qd.je/terms' },
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', color: 'var(--text-primary)', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem' }}>Terms of Service</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>Last Updated: April 2, 2026</p>
        
        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>1. Acceptance of Terms</h2>
          <p>
            By using the Lumina Pornz platform, you agree to these Terms of Service. If you do not agree, 
            please do not use the site. You must be at least 18 years of age to use this platform.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>2. User Content & Profiles</h2>
          <p>
            Users and creators are responsible for their own content and profiles. We do not tolerate 
            illegal content, harassment, or non-consensual sharing. Lumina reserves the right to 
            suspend or terminate any account found in violation of these safety standards.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>3. Payments & Billing</h2>
          <p>
            Some features of Lumina Pornz are premium. All payments and subscriptions are processed securely 
            under the Lumina platform agreement. Refunds are subject to our specific billing policies.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>4. Content Ownership</h2>
          <p>
            You retain all ownership of the content you upload, but you grant Lumina a non-exclusive 
            license to stream and distribute it through the platform according to your settings.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>5. Liability</h2>
          <p>
            Lumina is provided &quot;as is&quot; without warranty. We are not responsible for any indirect 
            damages that may occur through your use of the service.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
