// Pure request-classification policy shared with automated unit tests.
// Keep strictly mirrored in frontend/public/sw.js (classic SW cannot import ES modules reliably in all browsers).

const STATIC_EXT_RE = /\.(?:js|mjs|css|png|jpg|jpeg|webp|svg|ico|woff2?|ttf)$/i;

export function isSameOriginHttp(urlString, origin) {
  try {
    const url = new URL(urlString, origin);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
    return url.origin === origin;
  } catch {
    return false;
  }
}

export function isNeverCachePath(pathname) {
  if (!pathname || typeof pathname !== 'string') return true;
  if (pathname === '/api' || pathname.startsWith('/api/')) return true;
  if (pathname === '/sw.js' || pathname === '/manifest.webmanifest') return true;
  if (pathname.startsWith('/@') || pathname.startsWith('/src/') || pathname.startsWith('/node_modules/')) {
    return true;
  }
  return false;
}

export function shouldInterceptFetch({
  method = 'GET',
  url = '',
  origin = '',
  mode = '',
  hasAuthorization = false,
} = {}) {
  if (String(method).toUpperCase() !== 'GET') return { intercept: false, strategy: 'bypass' };
  if (hasAuthorization) return { intercept: false, strategy: 'bypass' };
  if (!isSameOriginHttp(url, origin)) return { intercept: false, strategy: 'bypass' };
  const parsed = new URL(url, origin);
  if (isNeverCachePath(parsed.pathname)) {
    return { intercept: false, strategy: 'network-only' };
  }
  if (mode === 'navigate') {
    return { intercept: true, strategy: 'network-first-shell' };
  }
  if (
    parsed.pathname.startsWith('/assets/') ||
    parsed.pathname.startsWith('/images/') ||
    STATIC_EXT_RE.test(parsed.pathname)
  ) {
    return { intercept: true, strategy: 'cache-first-static' };
  }
  return { intercept: false, strategy: 'bypass' };
}

export function shouldStoreResponse({ status = 0, type = '', cacheControl = '' } = {}) {
  if (status !== 200) return false;
  if (type && type !== 'basic') return false;
  if (/\bno-store\b/i.test(String(cacheControl || ''))) return false;
  return true;
}
