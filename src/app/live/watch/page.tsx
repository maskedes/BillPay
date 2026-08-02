import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import WatchClient from './WatchClient';
import styles from './watch.module.css';

export const dynamic = 'force-dynamic';

interface WatchPageProps {
  searchParams: { [key: string]: string | string[] | undefined };
}

export default async function WatchPage({ searchParams }: WatchPageProps) {
  const provider = (searchParams.provider as string) || 'hls';
  const src = (searchParams.src as string) || '';
  const title = (searchParams.title as string) || 'Live Stream';

  return (
    <div className={styles.wrapper}>
      <Navbar />
      <main className={styles.container}>
        <WatchClient
          initialProvider={provider}
          initialSrc={src}
          initialTitle={title}
        />
      </main>
      <Footer />
    </div>
  );
}