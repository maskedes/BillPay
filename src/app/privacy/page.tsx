import React from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export const metadata = {
  title: 'Privacy Policy',
  description: 'Read the Lumina Pornz Privacy Policy. Learn what data we collect, how we protect it, and your rights as a user of our adult streaming platform.',
  keywords: ['privacy policy', 'data protection', 'lumina privacy', 'gdpr', 'adult site privacy'],
  alternates: { canonical: 'https://lumina.qd.je/privacy' },
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', color: 'var(--text-primary)', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: 'var(--accent, #e63461)' }}>Privacy Policy</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '40px', fontSize: '0.9rem' }}>Effective Date: April 2, 2026</p>
        
        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>1. Information We Collect</h2>
          <p>
            Lumina collects information that you provide directly to us when you create an account, such as your phone number (verified via SMS), 
            and profile information. We also collect usage data to help provide a high-performance streaming experience.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>2. How We Use Information</h2>
          <p>
            We use the information to manage your account, verify your identity for billing and security, and to personalize your experience on the platform.
            Your phone number is used for authentication and OTP verification purposes only and will not be shared with third parties for marketing.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>3. Data Protection</h2>
          <p>
            We implement high-grade security measures to protect your personal information. All payments are processed through secure, 
            trusted payment gateways (such as Pesapal), and we do not store full payment card details on our servers.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>4. Your Rights</h2>
          <p>
            Under GDPR and other local regulations (including Ugandan Data Protection laws), you have the right to access, update, or 
            delete your data. You can delete your account at any time through the Settings page.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>5. Contact Us</h2>
          <p>If you have questions about this policy, please reach out to our privacy team at privacy@lumina.qd.je.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
