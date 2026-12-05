import type { Metadata } from 'next';

export async function generateMetadata({
  params,
}: {
  params: { name: string };
}): Promise<Metadata> {
  const raw = params?.name || '';
  let name = raw;
  try {
    name = decodeURIComponent(raw);
  } catch {
    name = raw;
  }

  const title = `${name} — Videos & Profile`;
  const description = `Watch videos from ${name} on Lumina Pornz. Browse their latest uploads, profile and exclusive content in HD.`;
  const canonical = `https://weblumina.co.uk/actor/${encodeURIComponent(name)}`;

  return {
    title,
    description,
    keywords: [name, `${name} videos`, `${name} porn`, 'creator profile', 'adult videos'],
    alternates: { canonical },
    openGraph: {
      type: 'profile',
      url: canonical,
      title: `${title} | Lumina Pornz`,
      description,
    },
  };
}

export default function ActorLayout({ children }: { children: React.ReactNode }) {
  return children;
}
