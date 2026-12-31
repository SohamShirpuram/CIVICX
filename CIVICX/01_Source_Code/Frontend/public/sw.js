/* Nanded SevaSetu / NWCMC — Secure Static-Only App Shell Service Worker
 * Security invariants:
 * - Strictly GET only, same-origin only, zero Authorization-bearing requests.
 * - NEVER caches /api/**, CSRF tokens, auth/session payloads, /sw.js, or /manifest.webmanifest.
 * - Only stores HTTP 200 basic responses without Cache-Control: no-store.
 */

const CACHE_NAME = 'nwcmc-shell-v1';
const APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/images/nanded-municipal-logo.png.jpeg',
];
const STATIC_EXT_RE = /\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|ico|woff2?|ttf)$/i;

function isNeverCachePath(pathname) {
  if (!pathname || typeof pathname !== 'string') return true;
  if (pathname === '/api' || pathname.startsWith('/api/')) return true;
  if (pathname === '/sw.js' || pathname === '/manifest.webmanifest') return true;
  if (pathname.startsWith('/@') || pathname.startsWith('/src/') || pathname.startsWith('/node_modules/')) {
    return true;
  }
  return false;
}

function shouldStore(response) {
  if (!response || response.status !== 200 || response.type !== 'basic') return false;
  const cc = response.headers.get('cache-control') || '';
  if (/\bno-store\b/i.test(cc)) return false;
  return true;
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(
        APP_SHELL_ASSETS.map((asset) => cache.add(new Request(asset, { cache: 'reload' })))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key.startsWith('nwcmc-shell-') && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (request.headers.has('authorization')) return;

  let parsed;
  try {
    parsed = new URL(request.url);
  } catch {
    return;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
  if (parsed.origin !== self.location.origin) return;
  if (isNeverCachePath(parsed.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (shouldStore(response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put('/index.html', copy)).catch(() => {});
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match('/index.html');
          if (cached) return cached;
          return new Response(
            '<!doctype html><html lang="mr"><head><meta charset="utf-8"><title>Offline</title></head><body style="font-family:sans-serif;padding:24px;"><h2>You are offline</h2><p>Please reconnect to continue using the portal. Saved drafts stay in this browser until synced.</p></body></html>',
            { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
          );
        })
    );
    return;
  }

  if (
    parsed.pathname.startsWith('/assets/') ||
    parsed.pathname.startsWith('/images/') ||
    STATIC_EXT_RE.test(parsed.pathname)
  ) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request).then((response) => {
          if (shouldStore(response)) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)).catch(() => {});
          }
          return response;
        });
      })
    );
  }
});
