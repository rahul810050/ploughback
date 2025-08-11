/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true }, // Keep if you don’t want image optimization
  eslint: {
    ignoreDuringBuilds: true,
  },
  experimental: {
    serverActions: true, // Optional if using server actions
  },
};

module.exports = nextConfig;
