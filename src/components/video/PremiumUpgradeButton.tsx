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

  const handleUpgrade = async () => {
    setLoading(true);
    setError(null);
    try {
      await initiatePremiumPayment(amount);
    } catch (err: any) {
      setError(err.message || 'Failed to initiate payment');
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
    </div>
  );
}
