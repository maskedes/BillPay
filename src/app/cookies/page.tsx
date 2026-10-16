import React from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export const metadata = {
  title: 'Cookie Policy',
  description: 'How Lumina Pornz uses cookies and similar technologies for authentication, preferences, analytics and advertising. Manage your cookie choices here.',
  keywords: ['cookie policy', 'cookies', 'lumina cookies', 'tracking', 'adult site cookies'],
  alternates: { canonical: 'https://lumina.qd.je/cookies' },
  robots: { index: true, follow: true },
};

export default function CookiesPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', color: 'var(--text-primary)', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: 'var(--accent, #e63461)' }}>Cookie Policy</h1>
        <p style={{ color: 'var(--text-secondary)', marginBottom: '40px', fontSize: '0.9rem' }}>Effective Date: April 2, 2026</p>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>1. What Are Cookies</h2>
          <p>
            Cookies are small text files stored on your device by your web browser. They help us remember your preferences, 
            authenticate your session, and improve your overall experience on Lumina.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>2. How We Use Cookies</h2>
          <p>We use the following types of cookies on our platform:</p>
          <ul style={{ marginTop: '12px', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <li><strong>Essential Cookies:</strong> Required for the platform to function — session authentication, security, and basic features.</li>
            <li><strong>Preference Cookies:</strong> Remember your settings such as theme preferences, language, and video quality choices.</li>
            <li><strong>Analytics Cookies:</strong> Help us understand how users interact with the platform so we can improve performance.</li>
            <li><strong>Advertising Cookies:</strong> Used to deliver relevant adverts and measure campaign performance (where applicable).</li>
          </ul>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>3. Third-Party Cookies</h2>
          <p>
            Some third-party services we use (such as payment processors, analytics providers, and content delivery networks) 
            may place their own cookies on your device. We do not control these cookies. Please refer to the respective 
            privacy policies of these third parties for more information.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>4. Managing Cookies</h2>
          <p>
            You can control and delete cookies through your browser settings. Most browsers allow you to block or delete 
            cookies entirely. However, please note that disabling essential cookies may affect the functionality of the platform.
          </p>
          <p style={{ marginTop: '12px' }}>
            To learn how to manage cookies in your browser, visit:
          </p>
          <ul style={{ marginTop: '8px', paddingLeft: '24px', display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <li><a href="https://support.google.com/chrome/answer/95647" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent, #e63461)' }}>Google Chrome</a></li>
            <li><a href="https://support.mozilla.org/kb/delete-cookies-remove-info-websites-stored" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent, #e63461)' }}>Mozilla Firefox</a></li>
            <li><a href="https://support.apple.com/guide/safari/manage-cookies" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent, #e63461)' }}>Safari</a></li>
            <li><a href="https://support.microsoft.com/en-us/microsoft-edge/delete-cookies" target="_blank" rel="noopener noreferrer" style={{ color: 'var(--accent, #e63461)' }}>Microsoft Edge</a></li>
          </ul>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>5. Updates to This Policy</h2>
          <p>
            We may update this Cookie Policy from time to time. Any changes will be posted on this page with an updated 
            effective date. Continued use of the platform after changes constitutes acceptance of the updated policy.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>6. Contact</h2>
          <p>
            If you have any questions about our use of cookies, please contact us at privacy@lumina.qd.je.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
