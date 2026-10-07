import Navbar from '@/components/layout/Navbar';
import Sidebar from '@/components/layout/Sidebar';
import Footer from '@/components/layout/Footer';
import LiveBanner from '@/components/live/LiveBanner';
import TelegramBanner from '@/components/TelegramBanner';
import { getLiveSessions } from '@/lib/liveStream';
import styles from './Live.module.css';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function LivePage() {
  // Real live sessions (WebRTC broadcasts + HLS streams). Falls back to
  // free demo HLS streams inside LiveBanner when nobody is live.
  const liveSessions = await getLiveSessions(30);

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <Sidebar />

      <main className={styles.container}>
        <header className={styles.header}>
          <div className={styles.title}>
            LIVE SHOWS <span className={styles.liveIndicator}>LIVE</span>
          </div>
          <p className={styles.description}>
            Watch your favorite creators live now. Start streaming instantly from your browser —
            real-time, interactive. Interact, chat, and support them live.
          </p>
        </header>

        <TelegramBanner />

        <LiveBanner initialSessions={liveSessions} />
      </main>

      <div className={styles.footerWrapper}>
        <Footer />
      </div>
    </div>
  );
}
