'use client';

import { useState } from 'react';
import { initiatePremiumPayment } from '@/lib/paymentService';
import { Loader2, Crown } from 'lucide-react';

interface PremiumUpgradeButtonProps {
  className?: string;
  amount?: number;
}

export default function PremiumUpgradeButton({ className, amount = 3500 }: PremiumUpgradeButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showIframe, setShowIframe] = useState(false);
  const [iframeUrl, setIframeUrl] = useState('');

  const handleUpgrade = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await initiatePremiumPayment(amount);
      if (data?.redirectUrl || data?.redirect_url) {
        setIframeUrl(data.redirectUrl || data.redirect_url);
        setShowIframe(true);
      } else {
        throw new Error('No checkout URL returned parameter');
      }
    } catch (err: any) {
      setError(err.message || 'Failed to initiate payment');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button 
        onClick={handleUpgrade}
        disabled={loading}
        className={className || "premium-btn"}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
          padding: '12px 24px',
          borderRadius: '12px',
          background: 'linear-gradient(135deg, #FFD700 0%, #FFA500 100%)',
          color: '#000',
          fontWeight: 'bold',
          border: 'none',
          cursor: loading ? 'not-allowed' : 'pointer',
          boxShadow: '0 4px 15px rgba(255, 165, 0, 0.3)',
          transition: 'transform 0.2s ease',
        }}
        onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.05)'}
        onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
      >
        {loading ? (
          <Loader2 className="animate-spin" size={20} />
        ) : (
          <Crown size={20} />
        )}
        {loading ? 'Processing...' : 'Upgrade to Premium'}
      </button>

      {error && <p style={{ color: '#ff4d4d', fontSize: '0.8rem', marginTop: '8px' }}>{error}</p>}

      {showIframe && (
        <div 
          onClick={() => setShowIframe(false)}
          style={{
            position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(8px)', zIndex: 9999,
            display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px', animation: 'fadeIn 0.25s ease'
          }}
        >
          <div 
            onClick={e => e.stopPropagation()}
            style={{
              width: '100%', maxWidth: '520px', background: '#0f172a', border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '20px', overflow: 'hidden', boxShadow: '0 40px 80px rgba(0,0,0,0.6)', 
              display: 'flex', flexDirection: 'column'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '18px 24px', borderBottom: '1px solid rgba(255,255,255,0.08)', background: 'rgba(255,255,255,0.03)' }}>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ display: 'inline-block', width: '10px', height: '10px', background: '#10b981', borderRadius: '50%', boxShadow: '0 0 8px #10b981' }}></span>
                Complete Payment
              </h3>
              <button 
                onClick={() => setShowIframe(false)}
                style={{ background: 'rgba(255,255,255,0.06)', border: '1px solid rgba(255,255,255,0.08)', color: '#fff', borderRadius: '50%', width: '32px', height: '32px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem'}}
              >×</button>
            </div>
            <iframe src={iframeUrl} style={{ width: '100%', height: '580px', border: 'none', display: 'block' }} title="Pesapal Secure Checkout" />
          </div>
        </div>
      )}
    </div>
  );
}
