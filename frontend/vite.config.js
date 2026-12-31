// Use only explicitly exported dev settings. Never load server secrets into Vite.
export function devServer(env) {
  const server = { port: 5173, strictPort: true }
  const prefix = env.DEV_API_PREFIX
  if (!prefix) return server
  if (!/^\/[\w-]+(?:\/[\w-]+)*$/.test(prefix)) {
    throw new Error('DEV_API_PREFIX must be a path without a trailing slash')
  }
  const target = new URL(env.DEV_BACKEND_ORIGIN || 'http://127.0.0.1:8080')
  if (!['http:', 'https:'].includes(target.protocol) || target.username ||
      target.password || target.pathname !== '/' || target.search || target.hash) {
    throw new Error('Expected an HTTP(S) backend origin without credentials')
  }
  server.proxy = { [`^${prefix}(?:/|[?]|$)`]: { target: target.origin, changeOrigin: target.protocol === 'https:' } }
  return server
}

export default {
  server: devServer({
    DEV_API_PREFIX: process.env.DEV_API_PREFIX || '/api/v1',
    DEV_BACKEND_ORIGIN: process.env.DEV_BACKEND_ORIGIN || 'http://127.0.0.1:8080',
  }),
}
