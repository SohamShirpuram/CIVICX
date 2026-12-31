import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { request } from '../frontend/src/api/request.js'
import { devServer } from '../frontend/vite.config.js'

test('proxy is opt-in and matches whole path segments', () => {
  assert.equal(devServer({}).proxy, undefined)
  const [rule] = Object.keys(devServer({ DEV_API_PREFIX: '/fixture' }).proxy)
  assert.match('/fixture/item', new RegExp(rule))
  assert.match('/fixture?q=1', new RegExp(rule))
  assert.doesNotMatch('/fixtures', new RegExp(rule))
  assert.throws(() => devServer({ DEV_API_PREFIX: '/' }))
  assert.throws(() => devServer({ DEV_API_PREFIX: '/fixture', DEV_BACKEND_ORIGIN: 'file:///tmp' }))
})

test('rejects external destinations before fetch', async () => {
  for (const path of ['https://example.org', '//example.org', '/\\example.org']) {
    await assert.rejects(request(path), TypeError)
  }
})

test('local HTTP transport', async t => {
  let calls = 0
  const server = createServer(async (req, res) => {
    if (req.url === '/api/v1/auth/csrf') {
      res.statusCode = 200
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ headerName: 'X-CSRF-TOKEN', token: 'test-csrf-token' }))
    }
    if (req.url === '/api/v1/auth/refresh') {
      res.statusCode = 401
      res.setHeader('Content-Type', 'application/json')
      return res.end(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'No refresh cookie' } }))
    }
    calls++
    if (req.url === '/disconnect') return req.socket.destroy()
    res.statusCode = Number(req.url.slice(1)) || 200
    res.setHeader('Content-Type', req.url === '/html' ? 'text/html' : 'application/json')
    const chunks = []
    for await (const chunk of req) chunks.push(chunk)
    res.end(req.url === '/broken' ? '{' : Buffer.concat(chunks))
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const nativeFetch = globalThis.fetch
  const origin = 'http://127.0.0.1:' + server.address().port
  t.mock.method(globalThis, 'fetch', (path, options) => nativeFetch(new URL(path, origin), options))

  const json = ['पाणी येत नाही', 'पानी नहीं आता', 'No water']
  assert.deepEqual(await request('/echo', { method: 'POST', json }), json)
  assert.equal(await request('/204'), null)
  for (const status of [400, 401, 403, 409, 500, 503]) {
    await assert.rejects(request('/' + status), { kind: 'http', status })
  }
  for (const path of ['/broken', '/html']) {
    await assert.rejects(request(path), { kind: 'format' })
  }
  const before = calls
  await assert.rejects(request('/disconnect', { method: 'POST', json }), { kind: 'network' })
  assert.equal(calls, before + 1)
  await assert.rejects(request('/echo', { signal: AbortSignal.abort() }), { kind: 'cancelled' })
})
