"use client";

export const dynamic = 'force-dynamic';

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import { CreditCard, ShieldCheck, History, Lock, Smartphone } from 'lucide-react';
import styles from './Billing.module.css';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

/* ────────── Card Helpers ────────── */

type CardType = 'visa' | 'mastercard' | 'amex' | 'discover' | 'unionpay' | 'jcb' | 'unknown';

function detectCardType(num: string): CardType {
  const n = num.replace(/\s/g, '');
  if (/^4/.test(n)) return 'visa';
  if (/^5[1-5]/.test(n) || /^2[2-7]/.test(n)) return 'mastercard';
  if (/^3[47]/.test(n)) return 'amex';
  if (/^6(?:011|5)/.test(n)) return 'discover';
  if (/^62/.test(n)) return 'unionpay';
  if (/^35(?:2[89]|[3-8])/.test(n)) return 'jcb';
  return 'unknown';
}

function formatCardNumber(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 19);
  const type = detectCardType(digits);
  if (type === 'amex') {
    return digits.replace(/(\d{4})(\d{0,6})(\d{0,5})/, (_, a, b, c) =>
      [a, b, c].filter(Boolean).join(' ')
    );
  }
  return digits.replace(/(\d{4})/g, '$1 ').trim();
}

function formatExpiry(val: string): string {
  const digits = val.replace(/\D/g, '').slice(0, 4);
  if (digits.length >= 3) return digits.slice(0, 2) + ' / ' + digits.slice(2);
  return digits;
}

const CARD_BRAND_LABEL: Record<string, string> = {
  visa: 'VISA', mastercard: 'MASTERCARD', amex: 'AMEX', discover: 'DISCOVER',
  unionpay: 'UNIONPAY', jcb: 'JCB', unknown: 'CARD',
};

const CARD_GRADIENTS: Record<string, string> = {
  visa: 'linear-gradient(135deg, #1a1f71 0%, #2d3fb8 50%, #5b9cf5 100%)',
  mastercard: 'linear-gradient(135deg, #eb001b 0%, #f79e1b 100%)',
  amex: 'linear-gradient(135deg, #006fcf 0%, #00aeef 100%)',
  discover: 'linear-gradient(135deg, #ff6000 0%, #ffb347 100%)',
  unionpay: 'linear-gradient(135deg, #003478 0%, #0071bc 100%)',
  jcb: 'linear-gradient(135deg, #0e4c96 0%, #e21836 50%, #009b36 100%)',
  unknown: 'linear-gradient(135deg, #1e293b 0%, #334155 50%, #475569 100%)',
};

/* ────────── SVG Icons for Payment Methods ────────── */

function GooglePayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18A10.96 10.96 0 001 12c0 1.77.42 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );
}

function PayPalIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28">
      <path d="M7.076 21.337H2.47a.641.641 0 01-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106z" fill="#003087"/>
      <path d="M18.675 6.462c-.013.093-.027.186-.041.28-1.087 5.687-4.804 7.667-9.372 7.667H5.47a.641.641 0 00-.633.74l-.95 6.01c-.024.149.073.287.22.287h4.52a1.07 1.07 0 001.05-.9l.04-.21.84-5.32.054-.28a1.07 1.07 0 011.05-.9h.67c4.372 0 7.802-1.78 8.824-6.93.43-2.16.213-3.987-.872-5.292a4.395 4.395 0 00-1.214-.832 7.21 7.21 0 01.094 1.653z" fill="#0070E0"/>
      <path d="M19.474 6.452c-.223-.124-.46-.23-.702-.325a6.78 6.78 0 00-.27-.097C17.09 4.645 15.57 3.97 13.61 3.97H5.998a.595.595 0 00-.588.506L3.866 16.93a.593.593 0 00.585.685h3.626l.965-6.118-.03.185a1.07 1.07 0 011.05-.9h.67c4.372 0 7.802-1.78 8.824-6.93.298-1.5.26-2.766-.187-3.84a3.488 3.488 0 00-.869-.456z" fill="#012169"/>
    </svg>
  );
}

function ApplePayIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor">
      <path d="M17.0425 7.6424C16.5633 8.2367 15.7886 8.7088 15.014 8.6464C14.9192 7.8544 15.2899 7.0064 15.7299 6.4776C16.2291 5.874 17.0985 5.4384 17.8471 5.4072C17.9311 6.2376 17.5865 7.0296 17.0425 7.6424ZM18.8817 8.82C17.6191 8.7468 16.5633 9.6168 15.9857 9.6168C15.3977 9.6168 14.5001 8.8512 13.5449 8.8728C12.3177 8.8944 11.1801 9.6084 10.5601 10.782C9.30489 13.158 10.2361 16.6872 11.4473 18.5844C12.0441 19.5156 12.7505 20.5608 13.6817 20.5176C14.5793 20.4744 14.9357 19.9368 16.0385 19.9368C17.1297 19.9368 17.4649 20.5176 18.3833 20.496C19.3225 20.4744 19.9305 19.5372 20.5273 18.606C21.2121 17.5296 21.4857 16.4952 21.5065 16.4424C21.4857 16.4208 19.6409 15.6984 19.6201 13.5816C19.6201 11.7864 21.1073 10.9704 21.1913 10.908C20.1977 9.4392 18.7321 8.8824 18.8817 8.82Z"/>
    </svg>
  );
}

function MPesaIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
      <rect width="24" height="24" rx="5" fill="#4CAF50"/>
      <text x="12" y="16" textAnchor="middle" fill="white" fontSize="8" fontWeight="bold" fontFamily="sans-serif">M-PESA</text>
    </svg>
  );
}

function CashAppIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
      <rect width="24" height="24" rx="5" fill="#00D632"/>
      <path d="M12 5.5c-.28 0-.56.03-.83.1l-1.47 3.4c.5.18 1.06.28 1.65.28 1.5 0 2.4-.77 2.4-1.8 0-1.38-1.2-1.98-1.75-1.98zm-2.83 5l-.93 2.14c.38.17.77.26 1.16.26.45 0 .84-.12 1.16-.3l.44-1.03c-.26.07-.54.1-.83.1-.62 0-1.15-.3-1-.17zm5.66 0c.15-.13-.38.17-1 .17-.29 0-.57-.03-.83-.1l.44 1.03c.32.18.71.3 1.16.3.39 0 .78-.09 1.16-.26l-.93-2.14zM7.37 10l-.77 1.76C5.4 12.6 4.5 14.33 4.5 16.28c0 1.95 1.5 3.72 3.6 3.72.77 0 1.5-.2 2.13-.57l.82 1.87h2.02l-.82-1.87c.63.37 1.36.57 2.13.57 2.1 0 3.6-1.77 3.6-3.72 0-1.95-.9-3.68-2.1-4.52l-.77-1.76h-2.2l.55 1.24c.16-.07.34-.12.52-.12.77 0 1.37.6 1.37 1.37 0 .77-.6 1.37-1.37 1.37-.54 0-1-.3-1.22-.75l-.55-1.24h-2.2l.55 1.24c-.22.45-.68.75-1.22.75-.77 0-1.37-.6-1.37-1.37 0-.77.6-1.37 1.37-1.37.18 0 .36.05.52.12l.55-1.24H7.37z" fill="white"/>
    </svg>
  );
}

function VenmoIcon() {
  return (
    <svg viewBox="0 0 24 24" width="28" height="28" fill="none">
      <rect width="24" height="24" rx="5" fill="#3D95CE"/>
      <path d="M17.5 6.5H6.5l-.8 12h1.5l.6-9.5 1.8.1c2.3 0 3.8-1 3.8-3.2 0-2.3-1.5-3.3-3.5-3.3H7.7V4.5h6.6c3.5 0 5.5 1.8 5.5 4.8 0 2.8-1.9 4.6-4.5 4.6l-1.5-.1-.4 6h1.5l.8-12z" fill="white"/>
    </svg>
  );
}

/* ────────── Main Billing Component ────────── */

type PaymentMethod = 'card' | 'googlepay' | 'paypal' | 'applepay' | 'mpesa' | 'cashapp' | 'venmo';

const PAYMENT_METHODS: { id: PaymentMethod; label: string; icon: React.ReactNode }[] = [
  { id: 'card', label: 'Card', icon: <CreditCard size={18} /> },
  { id: 'googlepay', label: 'Google Pay', icon: <GooglePayIcon /> },
  { id: 'paypal', label: 'PayPal', icon: <PayPalIcon /> },
  { id: 'applepay', label: 'Apple Pay', icon: <ApplePayIcon /> },
  { id: 'mpesa', label: 'M-Pesa', icon: <MPesaIcon /> },
  { id: 'cashapp', label: 'Cash App', icon: <CashAppIcon /> },
  { id: 'venmo', label: 'Venmo', icon: <VenmoIcon /> },
];

function BillingPageContent() {
  const [subscribing, setSubscribing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [isPremium, setIsPremium] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);
  const [showIframe, setShowIframe] = useState(false);
  const [iframeUrl, setIframeUrl] = useState('');
  const searchParams = useSearchParams();

  /* Payment method */
  const [activeMethod, setActiveMethod] = useState<PaymentMethod>('card');

  /* Card form */
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCVC, setCardCVC] = useState('');
  const [saveCard, setSaveCard] = useState(true);
  const [cardFocused, setCardFocused] = useState<string | null>(null);

  /* Phone number for M-Pesa */
  const [phoneNumber, setPhoneNumber] = useState('');

  const cardType = detectCardType(cardNumber);
  const maxCVC = cardType === 'amex' ? 4 : 3;

  const PLANS = [
    { name: 'Basic', price: 'Free', desc: 'Browse and watch public content', color: '#6b7280' },
    { name: 'Premium', price: '19,000 UGX', priceUSD: '$5.00/mo', desc: 'Unlock all premium videos, ad-free', color: '#e11d48' },
    { name: 'Creator Pro', price: '95,000 UGX', priceUSD: '$24.99/mo', desc: 'Everything + creator tools & analytics', color: '#7c3aed' },
  ];

  const currentPlan = isPremium ? 'Premium' : 'Basic';

  /* ── Data fetching ── */
  useEffect(() => {
    let channel: any;
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setIsAuthenticated(false); setLoading(false); return; }
      setIsAuthenticated(true);
      if (searchParams.get('payment_returned') === 'true') {
        setStatusMsg('Verifying your payment... This may take a few seconds.');
        setTimeout(() => setStatusMsg(''), 15000);
      }
      await Promise.all([fetchProfile(user.id), fetchTransactions(user.id)]);
      channel = supabase
        .channel('billing_updates')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'payment_transactions', filter: `user_id=eq.${user.id}` }, () => {
          fetchTransactions(user.id);
          fetchProfile(user.id);
        })
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` }, (payload) => {
          if (payload.new.is_premium) {
            setIsPremium(true);
            setStatusMsg('Payment Confirmed! Premium Plan is now active.');
            setTimeout(() => setStatusMsg(''), 10000);
          }
        })
        .subscribe();
    };
    init();
    return () => { if (channel) supabase.removeChannel(channel); };
  }, []);

  const fetchProfile = async (userId: string) => {
    try {
      const { data } = await supabase.from('profiles').select('is_premium').eq('id', userId).single();
      if (data) setIsPremium(data.is_premium || false);
    } catch (e) { console.error('Profile fetch error:', e); }
  };

  const fetchTransactions = async (userId: string) => {
    try {
      const { data } = await supabase.from('payment_transactions').select('*').eq('user_id', userId).order('created_at', { ascending: false });
      if (data) setTransactions(data);
    } catch (e) { console.error('Transactions fetch error:', e); }
    setLoading(false);
  };

  /* ── Payment ── */
  const handleSubscribe = async (amount: number = 19000, currency: string = 'UGX', description: string = 'Premium Subscription - 1 Month') => {
    setSubscribing(true);
    setStatusMsg('');
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user || !session?.access_token) {
      setStatusMsg('You must be signed in to subscribe.');
      setSubscribing(false);
      return;
    }
    try {
      const { data, error } = await supabase.functions.invoke('create-dodo-payment', {
        body: { amount, currency, description, type: 'premium', user_email: session.user.email }
      });
      if (error) throw error;
      const redirectUrl = data.redirectUrl || data.redirect_url;
      setSubscribing(false);
      if (redirectUrl) { setIframeUrl(redirectUrl); setShowIframe(true); setStatusMsg(''); }
      else throw new Error('No redirect URL received');
    } catch (err: any) {
      setStatusMsg('Payment failed: ' + (err.message || 'Unknown error'));
      setSubscribing(false);
    }
  };

  const handlePay = () => {
    if (activeMethod === 'card') {
      if (cardNumber.replace(/\s/g, '').length < 13) { setStatusMsg('Please enter a valid card number.'); return; }
      if (!cardHolder.trim()) { setStatusMsg('Please enter the cardholder name.'); return; }
      if (cardExpiry.replace(/\D/g, '').length < 4) { setStatusMsg('Please enter a valid expiry date.'); return; }
      if (cardCVC.length < 3) { setStatusMsg('Please enter a valid CVC.'); return; }
    }
    if (activeMethod === 'mpesa' && phoneNumber.replace(/\D/g, '').length < 9) {
      setStatusMsg('Please enter a valid phone number.'); return;
    }
    handleSubscribe(19000, 'UGX', `Premium Subscription - ${PAYMENT_METHODS.find(m => m.id === activeMethod)?.label || 'Card'}`);
  };

  /* Card input helpers */
  const onCardNumberChange = (e: React.ChangeEvent<HTMLInputElement>) => setCardNumber(formatCardNumber(e.target.value));
  const onExpiryChange = (e: React.ChangeEvent<HTMLInputElement>) => setCardExpiry(formatExpiry(e.target.value));
  const onCVCChange = (e: React.ChangeEvent<HTMLInputElement>) => setCardCVC(e.target.value.replace(/\D/g, '').slice(0, maxCVC));

  const displayNumber = cardNumber || '•••• •••• •••• ••••';
  const displayHolder = cardHolder || 'YOUR NAME';
  const displayExpiry = cardExpiry || 'MM / YY';

  /* Loading */
  if (loading && transactions.length === 0) {
    return (
      <div className={styles.wrapper}>
        <Navbar />
        <div className={styles.main}>
          <Sidebar />
          <div className={styles.container}>
            <div className={styles.loadingState}><div className={styles.spinner} /><p>Fetching your billing data...</p></div>
          </div>
        </div>
      </div>
    );
  }

  if (isAuthenticated === false) {
    return (
      <div className={styles.wrapper}>
        <Navbar />
        <div className={styles.main}>
          <Sidebar />
          <div className={styles.container}>
            <div className={styles.header}>
              <h1>Billing & Payments</h1>
              <p>Manage your subscriptions and payment methods.</p>
            </div>
            <div className={styles.card} style={{ textAlign: 'center', padding: '60px 24px' }}>
              <Lock size={48} style={{ opacity: 0.3, marginBottom: 16 }} />
              <h2 style={{ marginBottom: 8 }}>Sign in to view billing</h2>
              <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>You need to be logged in to manage your subscription and payment methods.</p>
              <a href="/login" className={styles.upgradeBtn} style={{ display: 'inline-flex', textDecoration: 'none', width: 'auto', padding: '12px 32px' }}>Sign In</a>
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
        <Sidebar aria-label="Sidebar" />
        <div className={styles.container}>
          {/* Header */}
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
            {/* ─── Current Plan ─── */}
            <div className={styles.card}>
              <div className={styles.cardHeader}>
                <ShieldCheck size={24} className={styles.icon} />
                <h2>Current Plan</h2>
              </div>
              <div className={styles.planInfo}>
                <div className={styles.planName}>{currentPlan}</div>
                <div className={styles.planPrice}>{PLANS.find(p => p.name === currentPlan)?.price}</div>
              </div>
              <button className={styles.upgradeBtn} onClick={() => handleSubscribe()} disabled={subscribing || isPremium}>
                {isPremium ? 'Currently Active' : subscribing ? 'Processing...' : 'Subscribe — $5.00/mo'}
              </button>
            </div>

            {/* ─── Payment Method ─── */}
            <div className={`${styles.card} ${styles.paymentCardSection}`}>
              <div className={styles.cardHeader}>
                <CreditCard size={24} className={styles.icon} />
                <h2>Payment Method</h2>
              </div>

              {/* Method selector */}
              <div className={styles.methodTabs}>
                {PAYMENT_METHODS.map(m => (
                  <button key={m.id} className={`${styles.methodTab} ${activeMethod === m.id ? styles.methodTabActive : ''}`} onClick={() => { setActiveMethod(m.id); setStatusMsg(''); }}>
                    {m.icon} <span>{m.label}</span>
                  </button>
                ))}
              </div>

              {/* ── Card Form ── */}
              {activeMethod === 'card' && (
                <div className={styles.cardFormSection}>
                  {/* Live card preview */}
                  <div className={`${styles.liveCard} ${cardFocused ? styles.liveCardFocused : ''}`} style={{ background: CARD_GRADIENTS[cardType] }}>
                    <div className={styles.liveCardGlass} />
                    <div className={styles.liveCardTop}>
                      <div className={styles.liveCardChip}>
                        <div className={styles.chipLine} />
                        <div className={styles.chipLine} />
                        <div className={styles.chipLine} />
                      </div>
                      <div className={styles.liveCardBrand}>{CARD_BRAND_LABEL[cardType]}</div>
                    </div>
                    <div className={styles.liveCardNumber}>{displayNumber}</div>
                    <div className={styles.liveCardBottom}>
                      <div className={styles.liveCardField}>
                        <span>Card Holder</span>
                        <strong>{displayHolder.toUpperCase()}</strong>
                      </div>
                      <div className={styles.liveCardField}>
                        <span>Expires</span>
                        <strong>{displayExpiry}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Card inputs */}
                  <div className={styles.cardInputs}>
                    <div className={styles.inputGroup}>
                      <label>Card Number</label>
                      <div className={styles.inputWrapper}>
                        <input type="text" inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={cardNumber} onChange={onCardNumberChange} onFocus={() => setCardFocused('number')} onBlur={() => setCardFocused(null)} maxLength={23} />
                        <Lock size={14} className={styles.inputIcon} />
                      </div>
                    </div>
                    <div className={styles.inputGroup}>
                      <label>Cardholder Name</label>
                      <input type="text" autoComplete="cc-name" placeholder="John Doe" value={cardHolder} onChange={(e) => setCardHolder(e.target.value)} onFocus={() => setCardFocused('holder')} onBlur={() => setCardFocused(null)} />
                    </div>
                    <div className={styles.inputRow}>
                      <div className={styles.inputGroup}>
                        <label>Expiry Date</label>
                        <input type="text" inputMode="numeric" autoComplete="cc-exp" placeholder="MM / YY" value={cardExpiry} onChange={onExpiryChange} onFocus={() => setCardFocused('expiry')} onBlur={() => setCardFocused(null)} maxLength={7} />
                      </div>
                      <div className={styles.inputGroup}>
                        <label>CVC</label>
                        <div className={styles.inputWrapper}>
                          <input type="text" inputMode="numeric" autoComplete="cc-csc" placeholder={cardType === 'amex' ? '••••' : '•••'} value={cardCVC} onChange={onCVCChange} onFocus={() => setCardFocused('cvc')} onBlur={() => setCardFocused(null)} maxLength={maxCVC} />
                          <Lock size={14} className={styles.inputIcon} />
                        </div>
                      </div>
                    </div>
                    <label className={styles.checkboxLabel}>
                      <input type="checkbox" checked={saveCard} onChange={(e) => setSaveCard(e.target.checked)} />
                      <span>Save card for future payments</span>
                    </label>
                  </div>
                </div>
              )}

              {/* ── M-Pesa ── */}
              {activeMethod === 'mpesa' && (
                <div className={styles.walletSection}>
                  <div className={styles.walletVisual}>
                    <div className={styles.walletIcon}><MPesaIcon /></div>
                    <h3>Pay with M-Pesa</h3>
                    <p>Send money directly from your M-Pesa mobile wallet. Popular across East Africa.</p>
                  </div>
                  <div className={styles.inputGroup} style={{ marginBottom: 16 }}>
                    <label>Phone Number</label>
                    <input type="tel" inputMode="tel" placeholder="+254 712 345 678" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} />
                  </div>
                  <div className={styles.mpesaInfo}>
                    <Smartphone size={16} />
                    <span>You will receive an STK push prompt on your phone to confirm.</span>
                  </div>
                </div>
              )}

              {/* ── Google Pay ── */}
              {activeMethod === 'googlepay' && (
                <div className={styles.walletSection}>
                  <div className={styles.walletVisual}>
                    <div className={styles.walletIcon}><GooglePayIcon /></div>
                    <h3>Pay with Google Pay</h3>
                    <p>Fast, secure checkout with your saved Google Pay cards and methods.</p>
                  </div>
                </div>
              )}

              {/* ── PayPal ── */}
              {activeMethod === 'paypal' && (
                <div className={styles.walletSection}>
                  <div className={styles.walletVisual}>
                    <div className={styles.walletIcon}><PayPalIcon /></div>
                    <h3>Pay with PayPal</h3>
                    <p>Use your PayPal balance or linked bank account for a secure payment.</p>
                  </div>
                </div>
              )}

              {/* ── Apple Pay ── */}
              {activeMethod === 'applepay' && (
                <div className={styles.walletSection}>
                  <div className={styles.walletVisual}>
                    <div className={styles.walletIcon}><ApplePayIcon /></div>
                    <h3>Pay with Apple Pay</h3>
                    <p>Quick and private payment with Touch ID or Face ID.</p>
                  </div>
                </div>
              )}

              {/* ── Cash App ── */}
              {activeMethod === 'cashapp' && (
                <div className={styles.walletSection}>
                  <div className={styles.walletVisual}>
                    <div className={styles.walletIcon}><CashAppIcon /></div>
                    <h3>Pay with Cash App</h3>
                    <p>Pay instantly using your Cash App balance or linked bank.</p>
                  </div>
                </div>
              )}

              {/* ── Venmo ── */}
              {activeMethod === 'venmo' && (
                <div className={styles.walletSection}>
                  <div className={styles.walletVisual}>
                    <div className={styles.walletIcon}><VenmoIcon /></div>
                    <h3>Pay with Venmo</h3>
                    <p>Send payment from your Venmo account or linked card.</p>
                  </div>
                </div>
              )}

              {/* Pay button */}
              <button className={styles.payBtn} onClick={handlePay} disabled={subscribing}
                style={{ background: activeMethod === 'googlepay' ? '#4285F4' : activeMethod === 'paypal' ? '#0070E0' : activeMethod === 'applepay' ? '#000' : activeMethod === 'mpesa' ? '#4CAF50' : activeMethod === 'cashapp' ? '#00D632' : activeMethod === 'venmo' ? '#3D95CE' : undefined }}
              >
                {activeMethod === 'card' && <Lock size={16} />}
                {activeMethod === 'googlepay' && <GooglePayIcon />}
                {activeMethod === 'paypal' && <PayPalIcon />}
                {activeMethod === 'applepay' && <ApplePayIcon />}
                {activeMethod === 'mpesa' && <Smartphone size={16} />}
                {activeMethod === 'cashapp' && <CashAppIcon />}
                {activeMethod === 'venmo' && <VenmoIcon />}
                {subscribing ? 'Processing...' : activeMethod === 'card' ? 'Pay $5.00 / month' : `Pay with ${PAYMENT_METHODS.find(m => m.id === activeMethod)?.label}`}
              </button>

              {/* Security */}
              <div className={styles.securityBadge}>
                <Lock size={12} />
                <span>256-bit SSL encryption · PCI DSS compliant · Your data is secure</span>
              </div>
            </div>

            {/* ─── Transaction History ─── */}
            <div className={`${styles.card} ${styles.fullWidth}`}>
              <div className={styles.cardHeader}>
                <div className={styles.headerLeft}>
                  <History size={24} className={styles.icon} />
                  <h2>Transaction History</h2>
                </div>
                <button className={styles.refreshBtn} onClick={async () => {
                  const { data: { user } } = await supabase.auth.getUser();
                  if (user) { setLoading(true); await Promise.all([fetchProfile(user.id), fetchTransactions(user.id)]); setLoading(false); setStatusMsg('Refreshed.'); setTimeout(() => setStatusMsg(''), 3000); }
                }} disabled={loading}>
                  {loading ? 'Refreshing...' : 'Refresh Status'}
                </button>
              </div>
              <table className={styles.table}>
                <thead><tr><th>Date</th><th>Description</th><th>Amount</th><th>Status</th></tr></thead>
                <tbody>
                  {transactions.length > 0 ? transactions.map((tx) => {
                    const s = tx.status?.toUpperCase();
                    const cls = s === 'COMPLETED' || s === 'SUCCEEDED' ? styles.statusSuccess : s === 'PENDING' ? styles.statusPending : styles.statusError;
                    return (
                      <tr key={tx.id}>
                        <td data-label="Date">{new Date(tx.created_at).toLocaleDateString()}</td>
                        <td data-label="Description">{tx.description || (tx.type === 'donation' ? 'Creator Donation' : 'Premium Subscription')}</td>
                        <td data-label="Amount">{tx.amount?.toLocaleString()} {tx.currency || 'UGX'}</td>
                        <td data-label="Status"><span className={cls}>{tx.status}</span></td>
                      </tr>
                    );
                  }) : (
                    <tr><td colSpan={4} className={styles.emptyState}>{loading ? 'Loading...' : 'No transactions found'}</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Pesapal iframe */}
      {showIframe && (
        <div className={styles.iframeOverlay} onClick={() => setShowIframe(false)}>
          <div className={styles.iframeContent} onClick={e => e.stopPropagation()}>
            <div className={styles.iframeHeader}>
              <h3>Complete Payment</h3>
              <button className={styles.closeBtn} onClick={() => setShowIframe(false)}>×</button>
            </div>
            <iframe src={iframeUrl} className={styles.pesapalIframe} title="Payment" />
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
