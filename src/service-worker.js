import { clientsClaim, setCacheNameDetails } from 'workbox-core';
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { registerRoute, NavigationRoute } from 'workbox-routing';
import { CacheFirst, NetworkFirst, StaleWhileRevalidate } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';

setCacheNameDetails({
  prefix: 'spendwise',
  suffix: 'v1',
  precache: 'precache',
  runtime: 'runtime',
});

clientsClaim();
self.skipWaiting();

cleanupOutdatedCaches();
// next-pwa's `fallbacks` option usually adds /offline.html to the manifest
// already. Adding it twice (with different revisions) makes Workbox throw and
// the whole worker fails to install, so only add it when it is missing.
const precacheEntries = self.__WB_MANIFEST || [];
if (!precacheEntries.some((entry) => (typeof entry === 'string' ? entry : entry.url) === '/offline.html')) {
  precacheEntries.push({ url: '/offline.html', revision: null });
}
precacheAndRoute(precacheEntries, {
  // The page links /manifest.json?v=<version> for cache busting; match it to
  // the precached /manifest.json so the app still finds it offline.
  ignoreURLParametersMatching: [/^utm_/, /^fbclid$/, /^v$/],
});

const imageCache = new CacheFirst({
  cacheName: 'spendwise-images',
  plugins: [
    new ExpirationPlugin({
      maxEntries: 60,
      maxAgeSeconds: 30 * 24 * 60 * 60,
    }),
  ],
});

const fontCache = new CacheFirst({
  cacheName: 'spendwise-fonts',
  plugins: [
    new ExpirationPlugin({
      maxEntries: 30,
      maxAgeSeconds: 365 * 24 * 60 * 60,
    }),
  ],
});

const staticCache = new StaleWhileRevalidate({
  cacheName: 'spendwise-static',
  plugins: [
    new ExpirationPlugin({
      maxEntries: 100,
      maxAgeSeconds: 30 * 24 * 60 * 60,
    }),
  ],
});

// Pages are cached so the app opens offline. Only real 200 responses are kept
// (never opaque or redirected ones), and the app clears this cache on sign-out.
const pageCache = new NetworkFirst({
  cacheName: 'spendwise-pages',
  networkTimeoutSeconds: 4,
  plugins: [
    new CacheableResponsePlugin({ statuses: [200] }),
    new ExpirationPlugin({ maxEntries: 40, maxAgeSeconds: 7 * 24 * 60 * 60 }),
  ],
});

registerRoute(({ request }) => request.destination === 'image', imageCache);
registerRoute(({ request }) => request.destination === 'font', fontCache);
registerRoute(
  ({ url }) => url.pathname.startsWith('/_next/static') || url.pathname.startsWith('/static'),
  staticCache
);
registerRoute(
  ({ request }) => request.destination === 'script' || request.destination === 'style',
  staticCache
);
// Supabase requests are deliberately NOT cached: responses carry one user's
// financial data and are keyed by URL only, so a shared device could serve
// them to the next account. Auth and data calls always go to the network.

const navigationHandler = async ({ event, request }) => {
  try {
    // Workbox needs the request passed explicitly when given an options
    // object; without it every navigation threw and showed the offline page.
    return await pageCache.handle({ event, request });
  } catch (error) {
    console.warn('[sw] navigation failed, showing offline page', error);
    return caches.match('/offline.html', { ignoreSearch: true });
  }
};

registerRoute(
  new NavigationRoute(navigationHandler, {
    // OAuth / magic-link callbacks must never be served from cache.
    denylist: [/^\/auth\/callback/, /^\/auth\/confirm/, /^\/api\//],
  })
);

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

// Drop the old Supabase response cache left behind by earlier versions.
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.delete('spendwise-api'));
});
