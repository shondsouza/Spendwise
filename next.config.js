/** @type {import('next').NextConfig} */
const withPWA = require('next-pwa');

const nextConfig = {
  reactStrictMode: true,
  // Keep output tracing scoped to this application when the machine has
  // additional lockfiles outside the repository (common in CI and Vercel).
  outputFileTracingRoot: __dirname,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
    ],
  },
  async headers() {
    return [
      {
        // Browsers must always revalidate the service worker, or users stay
        // stuck on an old version of the app after a deploy.
        source: '/service-worker.js',
        headers: [
          { key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' },
          { key: 'Service-Worker-Allowed', value: '/' },
          { key: 'Content-Type', value: 'application/javascript; charset=utf-8' },
        ],
      },
      {
        source: '/manifest.json',
        headers: [
          { key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' },
          { key: 'Content-Type', value: 'application/manifest+json' },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/login',
        destination: '/auth/login',
        permanent: true,
      },
      {
        source: '/signup',
        destination: '/auth/login',
        permanent: true,
      },
    ];
  },
};

module.exports = withPWA({
  dest: 'public',
  // next-pwa's auto-register only works with the Pages Router; the app
  // registers the worker itself in components/shared/pwa-status.tsx.
  register: false,
  skipWaiting: true,
  disable: process.env.NODE_ENV === 'development',
  buildExcludes: [
    /middleware-manifest\.json$/,
    // App Router builds list this file, but Next never serves it: precaching
    // it 404s and makes the whole service worker install fail.
    /app-build-manifest\.json$/,
    // Legacy-browser polyfills (nomodule): modern phones never load them.
    /chunks\/polyfills-.*\.js$/,
  ],
  // Precache only what the app shell needs from public/. Large unused images
  // (and the worker itself) would otherwise be downloaded on every phone.
  publicExcludes: [
    '!noprecache/**/*',
    '!images/**/*',
    '!*.png',
    '!*.jpg',
    '!service-worker.js',
    '!fallback-*.js',
    '!brand/logo/**/*',
  ],
  sw: 'service-worker.js',
  swSrc: './src/service-worker.js',
  fallbacks: {
    document: '/offline.html',
    image: '/brand/logo-mark.png',
  },
})(nextConfig);
