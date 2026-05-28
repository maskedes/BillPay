"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import { CreditCard, Plus, ShieldCheck, History } from 'lucide-react';
import styles from './Billing.module.css';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';


function BillingPageContent() {
  const [subscribing, setSubscribing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [isPremium, setIsPremium] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showIframe, setShowIframe] = useState(false);
  const [iframeUrl, setIframeUrl] = useState('');
  const searchParams = useSearchParams();

  const PLANS = [
    { name: 'Basic', price: 'Free' },
    { name: 'Premium', price: '19,000 UGX ($5.00)' },
    { name: 'Creator Pro', price: '95,000 UGX ($24.99)' }
  ];

  const currentPlan = isPremium ? 'Premium' : 'Basic';

  useEffect(() => {
    let channel: any;

    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Handle redirect back from Pesapal
      if (searchParams.get('payment_returned') === 'true') {
        setStatusMsg('Verifying your payment... This may take a few seconds.');
        setTimeout(() => setStatusMsg(''), 15000);
      }

      await Promise.all([
        fetchProfile(user.id),
        fetchTransactions(user.id)
      ]);

      // Realtime listener for subscription updates
      channel = supabase
        .channel('billing_updates')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'payment_transactions', filter: `user_id=eq.${user.id}` },
          () => {
            fetchTransactions(user.id);
            fetchProfile(user.id); // Refresh profile status too
          }
        )
        .on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
          (payload) => {
            if (payload.new.is_premium) {
              setIsPremium(true);
              setStatusMsg('Payment Confirmed! Premium Plan is now active.');
              setTimeout(() => setStatusMsg(''), 10000);
            }
          }
        )
        .subscribe();
    };

    init();

    return () => {
      if (channel) supabase.removeChannel(channel);
    };
  }, []);

  const fetchProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('country_code, country_name, is_premium')
      .eq('id', userId)
      .single();

    if (data) {
      setIsPremium(data.is_premium || false);
    }
  };

  const fetchTransactions = async (userId: string) => {
    const { data } = await supabase
      .from('payment_transactions')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (data) {
      setTransactions(data);
    }
    setLoading(false);
  };

  const handleSubscribe = async (amount: number = 19000, currency: string = 'UGX', description: string = "Premium Subscription - 1 Month") => {
    setSubscribing(true);
    setStatusMsg('');
    const { data: { session } } = await supabase.auth.getSession();
    
    if (!session?.user || !session?.access_token) {
      setStatusMsg("You must be signed in to subscribe.");
      setSubscribing(false);
      return;
    }

    try {
      // Calling Supabase Edge Function directly
      const { data, error } = await supabase.functions.invoke('create-pesapal-payment', {
        body: { 
          amount,
          currency,
          description,
          user_email: session.user.email
        }
      });

      if (error) throw error;

      const redirectUrl = data.redirectUrl || data.redirect_url;
      setSubscribing(false);

      if (redirectUrl) {
        setIframeUrl(redirectUrl);
        setShowIframe(true);
        setStatusMsg('');
      } else {
        throw new Error('No redirect URL received');
      }
    } catch (err: any) {
      console.error("Payment Error:", err);
      setStatusMsg('Payment failed to start: ' + (err.message || 'Unknown error'));
      setSubscribing(false);
    }
  };


  if (loading && transactions.length === 0) {
    return (
      <div className={styles.wrapper}>
        <Navbar />
        <div className={styles.main}>
          <Sidebar />
          <div className={styles.container}>
            <div className={styles.loadingState}>
               <div className={styles.spinner}></div>
               <p>Fetching your billing data...</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <div className={styles.main}>
        <Sidebar aria-label="Main Sidebar" />
        <div className={styles.container}>
          <div className={styles.header}>
            <h1>Billing & Payments</h1>
            <p>Manage your subscriptions and payment methods.</p>
            {statusMsg && (
              <div className={`${styles.statusBanner} ${statusMsg.toLowerCase().includes('confirmed') || statusMsg.toLowerCase().includes('success') ? styles.bannerSuccess : styles.bannerError}`}>
                {statusMsg}
              </div>
            )}
          </div>

          <div className={styles.grid}>
            {/* Current Plan */}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <ShieldCheck size={24} className={styles.icon} />
                <h2>Current Plan</h2>
              </div>
              <div className={styles.planInfo}>
                <div className={styles.planName}>
                  {currentPlan}
                </div>
                <div className={styles.planPrice}>
                  {PLANS.find(p => p.name === currentPlan)?.price}
                </div>
              </div>
              <button
                className={styles.upgradeBtn}
                onClick={() => handleSubscribe(19000, "UGX", "Premium Subscription - 1 Month")}
                disabled={subscribing || isPremium}
              >
                {isPremium ? 'Currently Active' : subscribing ? 'Processing...' : 'Subscribe - $5.00/mo'}
              </button>

            </div>

            {/* Payment Method / Card Selection */}
            <div className={`${styles.card} ${styles.paymentCardSection}`}>
              <div className={styles.cardHeader}>
                <CreditCard size={24} className={styles.icon} />
                <h2>Payment Card</h2>
              </div>

              <div className={styles.paymentInfo}>
                <div className={styles.creditCard}>
                  <div className={styles.cardGlass}></div>
                  <div className={styles.cardChip} />
                  <div className={styles.cardType}>VISA</div>
                  <div className={styles.cardNumber}>•••• •••• •••• 4242</div>
                  <div className={styles.cardBottom}>
                    <div className={styles.cardHolder}>
                      <span>Card Holder</span>
                      <strong>JOHN DOE</strong>
                    </div>
                    <div className={styles.cardExpiry}>
                      <span>Expires</span>
                      <strong>12/26</strong>
                    </div>
                  </div>
                </div>

                <div className={styles.cardActions}>
                  <button 
                    className={styles.primaryActionBtn} 
                    onClick={() => handleSubscribe(1000, "UGX", "Card Verification / Update")}
                    disabled={subscribing}
                  >
                    <Plus size={18} /> {subscribing ? 'Processing...' : 'Update Card'}
                  </button>
                  <button className={styles.secondaryActionBtn}>Set as Default</button>
                </div>
              </div>
            </div>

            <div className={`${styles.card} ${styles.fullWidth}`}>
              <div className={styles.cardHeader}>
                <div className={styles.headerLeft}>
                  <History size={24} className={styles.icon} />
                  <h2>Transaction History</h2>
                </div>
                <button 
                  className={styles.refreshBtn}
                  onClick={async () => {
                    const { data: { user } } = await supabase.auth.getUser();
                    if (user) {
                      setLoading(true);
                      await Promise.all([fetchProfile(user.id), fetchTransactions(user.id)]);
                      setLoading(false);
                      setStatusMsg('Status refreshed successfully.');
                      setTimeout(() => setStatusMsg(''), 3000);
                    }
                  }}
                  disabled={loading}
                >
                  {loading ? 'Refreshing...' : 'Refresh Status'}
                </button>
              </div>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.length > 0 ? (
                    transactions.map((tx) => {
                      const normalizedStatus = tx.status?.toUpperCase();
                      const statusClass = normalizedStatus === 'COMPLETED' || normalizedStatus === 'SUCCEEDED' ? styles.statusSuccess
                                        : normalizedStatus === 'PENDING' ? styles.statusPending
                                        : styles.statusError;
                      return (
                        <tr key={tx.id}>
                          <td>{new Date(tx.created_at).toLocaleDateString()}</td>
                          <td>{tx.description || (tx.type === 'donation' ? 'Creator Donation' : 'Premium Subscription')}</td>
                          <td>{tx.amount?.toLocaleString()} {tx.currency || 'UGX'}</td>
                          <td>
                            <span className={statusClass}>
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={4} className={styles.emptyState}>
                        {loading ? 'Loading history...' : 'No transactions found'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {showIframe && (
        <div className={styles.iframeOverlay} onClick={() => setShowIframe(false)}>
          <div className={styles.iframeContent} onClick={e => e.stopPropagation()}>
            <div className={styles.iframeHeader}>
              <h3>Complete Payment</h3>
              <button className={styles.closeBtn} onClick={() => setShowIframe(false)}>×</button>
            </div>
            <iframe 
              src={iframeUrl} 
              className={styles.pesapalIframe} 
              title="Pesapal Payment"
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div>Loading billing page...</div>}>
      <BillingPageContent />
    </Suspense>
  );
}
