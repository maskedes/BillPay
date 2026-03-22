"use client";

import { useState } from 'react';
import { Gift, X } from 'lucide-react';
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

      // 1. Call Dodo Edge Function for Donation
      const { data: { session } } = await supabase.auth.getSession();
      const { data, error } = await supabase.functions.invoke('create-dodo-payment', {
        headers: {
          Authorization: `Bearer ${session?.access_token}`,
        },
        body: { 
          product_id: 'pdt_0NauzhnDOGG1oNbZcLl3V', // The user's Dodo product ID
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
        <Gift size={20} className={styles.giftIcon} /> 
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
              <Gift size={32} className={styles.headerIcon} />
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
