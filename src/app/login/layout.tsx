import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sign In or Join',
  description: 'Sign in to your Lumina Pornz account or create a new one to watch premium videos, follow creators and go live.',
  robots: { index: false, follow: true },
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return children;
}
