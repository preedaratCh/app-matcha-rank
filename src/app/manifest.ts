import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Matcha Rank',
    short_name: 'Matcha Rank',
    start_url: '/',
    display: 'standalone',
    background_color: '#f6f1e4',
    theme_color: '#f6f1e4',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  };
}
