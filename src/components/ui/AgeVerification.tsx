"use client";

import { useState, useEffect } from 'react';
import styles from './AgeVerification.module.css';

export default function AgeVerification() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const verified = localStorage.getItem('age-verified');
    if (!verified) {
      setShow(true);
    }
  }, []);

  const handleVerify = () => {
    localStorage.setItem('age-verified', 'true');
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className={styles.overlay}>
      <div className={styles.modal}>
        <div className={styles.brand}>
          E-porns<span>.</span>
        </div>
        <h1>Age Verification Required</h1>
        <p>
          This website contains adult-oriented content. You must be at least 18 years old or the age 
          of majority in the jurisdiction from which you are accessing this website to continue.
        </p>
        
        <div className={styles.warning}>
          By entering, you agree to our Terms of Service and Privacy Policy.
        </div>

        <div className={styles.actions}>
          <button className={styles.verifyBtn} onClick={handleVerify}>
            ENTER (I AM 18+)
          </button>
          <button className={styles.cancelBtn} onClick={() => window.location.href = 'https://google.com'}>
            EXIT
          </button>
        </div>
      </div>
    </div>
  );
}
