import React from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export default function ContactPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', color: '#fff', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem' }}>Contact Lumina</h1>
        <p style={{ color: '#aaa', marginBottom: '40px', fontSize: '1.25rem' }}>
          Have questions or need support? Our team is available 24/7 to help you with your account, billing, or creator inquiries.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '32px', marginBottom: '80px' }}>
          <section style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: '32px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: '#ff4d00' }}>Support & Help</h2>
            <p style={{ fontSize: '0.9rem', color: '#aaa', marginBottom: '24px' }}>General inquiries or technical troubleshooting.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>support@lumina.qd.je</p>
          </section>

          <section style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: '32px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: '#ff4d00' }}>Billing Inquiries</h2>
            <p style={{ fontSize: '0.9rem', color: '#aaa', marginBottom: '24px' }}>Questions regarding payments, refunds, or Premium.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>billing@lumina.qd.je</p>
          </section>

          <section style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: '32px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: '#ff4d00' }}>Creator Relations</h2>
            <p style={{ fontSize: '0.9rem', color: '#aaa', marginBottom: '24px' }}>Become a model or join the Lumina Creator Studio.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>creators@lumina.qd.je</p>
          </section>

          <section style={{ backgroundColor: 'rgba(255, 255, 255, 0.05)', padding: '32px', borderRadius: '16px', border: '1px solid rgba(255, 255, 255, 0.1)' }}>
            <h2 style={{ fontSize: '1.25rem', marginBottom: '8px', color: '#ff4d00' }}>Report a Safety Issue</h2>
            <p style={{ fontSize: '0.9rem', color: '#aaa', marginBottom: '24px' }}>Report inappropriate or non-consensual content.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold' }}>safety@lumina.qd.je</p>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
