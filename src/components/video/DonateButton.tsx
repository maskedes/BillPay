"use client";

import { useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './DonateButton.module.css';

interface DonateButtonProps {
  videoId: string;
  creatorId: string;
}

export default function DonateButton({ videoId, creatorId }: DonateButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const handleDonate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatusMsg('');

    const parsedAmount = parseInt(amount.replace(/,/g, ''), 10);
    
    if (isNaN(parsedAmount) || parsedAmount < 1000) {
      setStatusMsg('Minimum donation is 1,000 UGX');
      setLoading(false);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setStatusMsg('Please sign in to donate');
        setLoading(false);
        return;
      }

      // 1. Call Pesapal Edge Function for Donation
      const { data, error } = await supabase.functions.invoke('create-pesapal-payment', {
        body: { 
          amount: parsedAmount, 
          description: `Donation to Creator for Video ${videoId.substring(0,8)}`,
          type: 'donation',
          metadata: {
            video_id: videoId,
            creator_id: creatorId
          }
        }
      });

      if (error) throw error;

      if (data?.redirectUrl) {
        setStatusMsg('Redirecting to payment gateway...');
        window.location.href = data.redirectUrl;
      } else {
        throw new Error('No redirect URL from payment gateway');
      }

    } catch (err: any) {
      console.error('Donation error:', err);
      setStatusMsg('Failed to start payment: ' + (err.message || 'Unknown error'));
      setLoading(false);
    }
  };

  return (
    <>
      <button 
        className={styles.donateBtnOuter} 
        onClick={() => setIsOpen(true)}
        aria-label="Donate to creator"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="currentColor" className={styles.giftIcon} viewBox="0 0 16 16">
          <path d="M3 2.5a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0v.006c0 .07 0 .27-.038.494H15a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h2.038A3 3 0 0 1 3 2.506zm1.068.5H7v-.5a1.5 1.5 0 1 0-3 0c0 .085.002.274.045.43zM9 3h2.932l.023-.07c.043-.156.045-.345.045-.43a1.5 1.5 0 0 0-3 0zm6 4v7.5a1.5 1.5 0 0 1-1.5 1.5H9V7zM2.5 16A1.5 1.5 0 0 1 1 14.5V7h6v9z"/>
        </svg>
        <span className={styles.btnText}>Donate</span>
      </button>

      {isOpen && (
        <div className={styles.modalOverlay} onClick={() => !loading && setIsOpen(false)}>
          <div className={styles.modalContent} onClick={e => e.stopPropagation()}>
            <button 
              className={styles.closeBtn} 
              onClick={() => !loading && setIsOpen(false)}
              title="Close"
              aria-label="Close modal"
            >
              <X size={24} />
            </button>
            
            <div className={styles.modalHeader}>
              <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" fill="currentColor" className={styles.headerIcon} viewBox="0 0 16 16">
                <path d="M3 2.5a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0v.006c0 .07 0 .27-.038.494H15a1 1 0 0 1 1 1v1a1 1 0 0 1-1 1H1a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h2.038A3 3 0 0 1 3 2.506zm1.068.5H7v-.5a1.5 1.5 0 1 0-3 0c0 .085.002.274.045.43zM9 3h2.932l.023-.07c.043-.156.045-.345.045-.43a1.5 1.5 0 0 0-3 0zm6 4v7.5a1.5 1.5 0 0 1-1.5 1.5H9V7zM2.5 16A1.5 1.5 0 0 1 1 14.5V7h6v9z"/>
              </svg>
              <h2>Support the Creator</h2>
              <p>Your donation helps creators keep making great content.</p>
            </div>

            <form onSubmit={handleDonate} className={styles.donateForm}>
              <div className={styles.inputGroup}>
                <span className={styles.currencyPrefix}>UGX</span>
                <input 
                  type="number" 
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 5000"
                  min="1000"
                  step="1000"
                  required
                  disabled={loading}
                  className={styles.amountInput}
                />
              </div>

              {statusMsg && (
                <div className={`${styles.statusMsg} ${statusMsg.includes('failed') || statusMsg.includes('sign in') || statusMsg.includes('Minimum') ? styles.errorMsg : styles.successMsg}`}>
                  {statusMsg}
                </div>
              )}

              <button 
                type="submit" 
                className={styles.submitBtn}
                disabled={loading || !amount}
              >
                {loading ? 'Processing...' : 'Donate Now'}
              </button>
              
              <div className={styles.presetAmounts}>
                <button type="button" onClick={() => setAmount('5000')} disabled={loading}>5K</button>
                <button type="button" onClick={() => setAmount('10000')} disabled={loading}>10K</button>
                <button type="button" onClick={() => setAmount('20000')} disabled={loading}>20K</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
