import React from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export const metadata = {
  title: 'About Us',
  description: 'Learn about Lumina Pornz — a premium adult streaming and creator monetization platform delivering 4K video worldwide with secure, high-performance infrastructure.',
  keywords: ['about lumina', 'adult streaming platform', 'creator monetization', 'premium porn site'],
  alternates: { canonical: 'https://lumina.qd.je/about' },
  openGraph: {
    type: 'website',
    url: 'https://lumina.qd.je/about',
    title: 'About Lumina Pornz',
    description: 'A premium adult streaming and creator monetization platform delivering 4K video worldwide.',
  },
};

export default function AboutPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: 'var(--accent, #e63461)' }}>About Lumina</h1>
        
        <section style={{ marginBottom: '40px' }}>
          <p style={{ fontSize: '1.25rem' }}>
            Lumina is a premium video streaming and creator monetization platform, designed for high-performance 
            distribution and secure content access. We specialize in providing tools for creators to monetize 
            their work while offering fans a sleek, integrated streaming experience.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>Our Mission</h2>
          <p>
            To empower independent creators with the most robust streaming and bill-payment tools in the industry. 
            Lumina was built to ensure that high-quality content is distributed securely, fairly, and with the 
            best possible user experience.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h2 style={{ fontSize: '1.5rem', marginBottom: '16px', color: 'var(--accent, #e63461)' }}>Technology Driven</h2>
          <p>
            We leverage state-of-the-art serverless architecture and globally distributed streaming to ensure that 
            no matter where you are, Lumina delivers content with zero latency.
          </p>
        </section>

        <section style={{ marginBottom: '40px' }}>
          <h3 style={{ marginBottom: '8px', color: 'var(--accent, #e63461)' }}>Global Reach</h3>
          <p>With nodes in over 10 regions, Lumina is the world&apos;s most accessible premium streaming platform for the adult entertainment industry.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
