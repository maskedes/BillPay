import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Lumina Pornz — Premium Porn Videos & 4K Adult Streaming',
    short_name: 'Lumina Pornz',
    description:
      'Stream premium adult videos in 4K on Lumina Pornz — fast, ad-light porn streaming with live shows, creator uploads and HD playback. 18+ only.',
    start_url: '/',
    display: 'standalone',
    background_color: '#0b0b12',
    theme_color: '#e63461',
    orientation: 'portrait',
    categories: ['entertainment', 'video'],
    icons: [
      { src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/favicon.png', sizes: '32x32', type: 'image/png' },
      { src: '/logo.png', sizes: '500x500', type: 'image/png', purpose: 'any' },
    ],
  };
}
