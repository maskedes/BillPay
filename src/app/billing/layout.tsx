import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Billing & Premium Plans',
  description: 'Manage your Lumina Pornz subscription and payment methods. Compare our Basic, Premium and Creator Pro plans and pay securely by card, PayPal, M-Pesa and more.',
  keywords: ['lumina billing', 'premium subscription', 'adult site pricing', 'payment methods', 'mpesa porn', 'paypal adult'],
  alternates: { canonical: 'https://lumina.qd.je/billing' },
  openGraph: {
    type: 'website',
    url: 'https://lumina.qd.je/billing',
    title: 'Billing & Premium Plans | Lumina Pornz',
    description: 'Compare plans and manage your Lumina Pornz subscription securely.',
  },
};

export default function BillingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
