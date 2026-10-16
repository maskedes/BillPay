import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Notifications',
  description: 'Your Lumina Pornz notifications — likes, comments, follows and activity on your account.',
  robots: { index: false, follow: true },
};

export default function NotificationsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
