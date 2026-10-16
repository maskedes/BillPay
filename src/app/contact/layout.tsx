import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us',
  description: 'Get in touch with Lumina Pornz. Contact support, billing, creator relations or report a safety issue — we respond to every enquiry.',
  keywords: ['contact lumina', 'lumina support', 'billing help', 'creator relations', 'report content'],
  alternates: { canonical: 'https://lumina.qd.je/contact' },
  openGraph: {
    type: 'website',
    url: 'https://lumina.qd.je/contact',
    title: 'Contact Lumina Pornz',
    description: 'Contact support, billing, creator relations or report a safety issue.',
  },
};

export default function ContactLayout({ children }: { children: React.ReactNode }) {
  return children;
}
