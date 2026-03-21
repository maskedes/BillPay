/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    domains: [
      'images.unsplash.com', 
      'images.pexels.com', 
      'di.phncdn.com', 
      'static-hw.xvideos.com', 
      'api.dicebear.com'
    ],
  },
  reactStrictMode: true,
};

export default nextConfig;
