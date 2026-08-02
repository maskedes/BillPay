/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: [
      'images.unsplash.com', 
      'images.pexels.com', 
      'di.phncdn.com', 
      'static-hw.xvideos.com', 
      'api.dicebear.com',
      'pub-6de60f78482f425fb30f09693438335d.r2.dev'
    ],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Content-Security-Policy',
            value: "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://*.vercel-scripts.com https://*.infolinks.com https://*.profitablecpmratenetwork.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: *; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' * https://pub-6de60f78482f425fb30f09693438335d.r2.dev; media-src 'self' blob: https://pub-6de60f78482f425fb30f09693438335d.r2.dev; frame-src 'self' *;",
          },
        ],
      },
    ];
  },
  reactStrictMode: true,
};

export default nextConfig;
