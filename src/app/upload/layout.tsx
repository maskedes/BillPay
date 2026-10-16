import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Creator Content Studio',
  description: 'Upload your videos and earn on Lumina Pornz. Secure uploads, 4K delivery, global reach and creator monetization tools in one studio.',
  keywords: ['upload videos', 'creator studio', 'earn money online', 'adult creator platform', 'monetize videos'],
  alternates: { canonical: 'https://lumina.qd.je/upload' },
  openGraph: {
    type: 'website',
    url: 'https://lumina.qd.je/upload',
    title: 'Creator Content Studio | Lumina Pornz',
    description: 'Upload your videos and earn on Lumina Pornz with secure, high-performance delivery.',
  },
};

export default function UploadLayout({ children }: { children: React.ReactNode }) {
  return children;
}
