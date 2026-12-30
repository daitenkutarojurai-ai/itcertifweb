/**
 * sw.js — service worker for zerodaystories.com
 *
 * Strategy:
 *   - HTML pages: network-first (fall back to cache when offline)
 *   - CSS / JS / images / fonts: stale-while-revalidate
 *   - Question/learning JSON data: stale-while-revalidate too
 *   - Cross-origin (Google Fonts): cache-first with long TTL
 *
 * Bump CACHE_VERSION to invalidate clients on next visit.
 */

const CACHE_VERSION = 'v154-2026-12-30-zero-day-v140';
const RUNTIME_CACHE = `cq-runtime-${CACHE_VERSION}`;
const PRECACHE      = `cq-precache-${CACHE_VERSION}`;

// Precached so the main pages open offline on the second visit. Only list files that exist
// (test/exam-pages.test.js checks it); one failed file does not block the others.
const PRECACHE_URLS = [
  '/',
  '/stories/',
  '/daily/',
  '/password/',
  '/certifications/',
  '/exam-changes/',
  '/path.html',
  '/profile.html',
  '/src/styles/site.css?v=140',
  '/src/styles/stories.css?v=140',
  '/src/styles/main.css?v=140',
  '/src/styles/desktop.css?v=140',
  '/src/styles/path.css?v=140',
  '/src/styles/profile.css?v=140',
  '/src/cq-core.js?v=140',
  '/src/story-demos.js?v=140',
  '/src/daily-five.js?v=140',
  '/src/password-score.js?v=140',
  '/src/exam.js?v=140',
  '/src/path-progress.js?v=140',
  '/src/path.js?v=140',
  '/src/profile.js?v=140',
  '/src/auth.js?v=140',
  '/src/auth-ui.js?v=140',
  '/src/sync.js?v=140',
  '/data/cosmetics.json',
  '/src/assets/icons/favicon-96.png?v=5',
  '/src/assets/icons/favicon-32.png?v=5',
  '/src/assets/icons/favicon-192.png?v=5',
  '/manifest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(PRECACHE)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== PRECACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

function isHTML(request) {
  return request.mode === 'navigate' ||
    (request.destination === 'document') ||
    (request.headers.get('accept') || '').includes('text/html');
}

async function networkFirst(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
    return response;
  } catch (e) {
    const cached = await cache.match(request);
    if (cached) return cached;
    // Only fall back to index.html for root-like navigations, not arbitrary paths
    const url = new URL(request.url);
    if (url.pathname === '/' || url.pathname === '/index.html') {
      const fallback = await caches.match('/');
      if (fallback) return fallback;
    }
    throw e;
  }
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(RUNTIME_CACHE);
  const cached = await cache.match(request);
  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) cache.put(request, response.clone()).catch(() => {});
      return response;
    })
    .catch(() => cached);
  return cached || fetchPromise;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;

  // Only handle GET; skip everything else (POST, etc.)
  if (req.method !== 'GET') return;

  // Films are asked for in pieces (Range), which the cache cannot hold.
  if (req.destination === 'video' || req.headers.has('range')) return;

  const url = new URL(req.url);

  // Skip cross-origin except for Google Fonts (which we want cached aggressively)
  if (url.origin !== self.location.origin) {
    if (url.host === 'fonts.googleapis.com' || url.host === 'fonts.gstatic.com') {
      event.respondWith(staleWhileRevalidate(req));
    }
    return; // Let the browser handle other cross-origin requests
  }

  // HTML pages: network-first
  if (isHTML(req)) {
    event.respondWith(networkFirst(req));
    return;
  }

  // Own-origin CSS + JS: stale-while-revalidate. The previous network-first
  // strategy was added because an older deploy served stale CSS for one
  // visit and broke mobile layout — but that was before the unified `?v=N`
  // cache-bust was in place. With versioned URLs, the cache key changes on
  // every deploy, so SWR can't serve last-deploy's CSS to this-deploy's
  // HTML. Versioned URL hit → cache or refresh; unversioned URL miss →
  // fall through to the catch-all SWR below. Net result: instant first
  // paint, version bumps still propagate immediately.

  // Path / cosmetics JSON: cache-first with background refresh so the path
  // map works offline after the first visit. Tiny payloads (~2-8 KB each).
  if (url.pathname.startsWith('/data/paths/') || url.pathname === '/data/cosmetics.json') {
    event.respondWith(staleWhileRevalidate(req));
    return;
  }

  // Images / fonts / other data: stale-while-revalidate (bandwidth-friendly)
  event.respondWith(staleWhileRevalidate(req));
});

// Allow page to ask the SW to skip waiting (manual update flow)
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
