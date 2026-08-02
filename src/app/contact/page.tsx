import React from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import styles from '../Home.module.css';

export default function ContactPage() {
  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main style={{ padding: '80px 24px', maxWidth: '800px', margin: '0 auto', lineHeight: '1.6' }}>
        <h1 style={{ marginBottom: '32px', fontSize: '2.5rem', color: '#ff4d00' }}>Contact Lumina</h1>
        <p style={{ marginBottom: '40px', fontSize: '1.25rem' }}>
          Have questions or need support? Our team is available 24/7 to help you with your account, billing, or creator inquiries.
        </p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px', marginBottom: '80px' }}>
          <div style={{ padding: '24px 0' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '8px', color: '#ff4d00' }}>Support & Help</h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '12px' }}>General inquiries or technical troubleshooting.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold', color: '#ff4d00' }}>support@lumina.qd.je</p>
          </div>

          <div style={{ padding: '24px 0' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '8px', color: '#ff4d00' }}>Billing Inquiries</h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '12px' }}>Questions regarding payments, refunds, or Premium.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold', color: '#ff4d00' }}>billing@lumina.qd.je</p>
          </div>

          <div style={{ padding: '24px 0' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '8px', color: '#ff4d00' }}>Creator Relations</h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '12px' }}>Become a model or join the Lumina Creator Studio.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold', color: '#ff4d00' }}>creators@lumina.qd.je</p>
          </div>

          <div style={{ padding: '24px 0' }}>
            <h2 style={{ fontSize: '1.2rem', marginBottom: '8px', color: '#ff4d00' }}>Report a Safety Issue</h2>
            <p style={{ fontSize: '0.9rem', marginBottom: '12px' }}>Report inappropriate or non-consensual content.</p>
            <p style={{ fontSize: '1.1rem', fontWeight: 'bold', color: '#ff4d00' }}>safety@lumina.qd.je</p>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
