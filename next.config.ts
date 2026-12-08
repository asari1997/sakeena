import type { NextConfig } from 'next';
import withSerwistInit from '@serwist/next';

const withSerwist = withSerwistInit({
  swSrc: 'src/app/sw.ts',
  swDest: 'public/sw.js',
  disable: process.env.NODE_ENV !== 'production',
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: {}, // Membungkam konflik Turbopack vs Webpack plugin dari Serwist
};

export default process.env.NODE_ENV === 'production'
  ? withSerwist(nextConfig)
  : nextConfig;