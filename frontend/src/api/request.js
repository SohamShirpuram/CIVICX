export class ApiError extends Error {
  constructor(
    kind,
    status = 0,
    {
      code = null,
      detail = null,
      fieldErrors = {},
      retryAfterSeconds = null,
      requestId = null,
    } = {},
  ) {
    super(detail || kind)
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.retryAfterSeconds = retryAfterSeconds
    this.requestId = requestId
  }
}

const REQUEST_ID_HEADER_NAME = 'X-Request-Id'
const DEFAULT_TIMEOUT_MS = 30000
const SUPPORTED_RESPONSE_TYPES = new Set(['json', 'blob'])
const JSON_CONTENT_TYPE_RE = /^application\/(?:[\w.-]+\+)?json(?:;|$)/i

const RAW_BASE_URL = (import.meta?.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

// Stored strictly in JS memory; never persisted to localStorage, sessionStorage, or URLs.
let accessToken = null
let sessionId = null
let refreshPromise = null

export function setAuthSession({ accessToken: token, sessionId: sid }) {
  accessToken = typeof token === 'string' && token.length > 0 ? token : null
  sessionId = typeof sid === 'string' && sid.length > 0 ? sid : null
}

export function clearAuthSession() {
  accessToken = null
  sessionId = null
  refreshPromise = null
}

export function hasAuthSession() {
  return Boolean(accessToken)
}

export function getSessionId() {
  return sessionId
}

export function clearCsrfToken() {
  // Preserved as no-op export for caller compatibility; auth uses in-memory RS256 Bearer + HttpOnly refresh cookie.
}

function resolveUrl(path) {
  if (typeof path !== 'string' || !path.startsWith('/') || path.startsWith('//') || /[\\\s#]/.test(path)) {
    throw new TypeError('Expected a root-relative API path')
  }
  return RAW_BASE_URL ? `${RAW_BASE_URL}${path}` : path
}

function generateRequestId() {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID()
  }
  return 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10)
}

function parseRetryAfterHeader(response) {
  const raw = response.headers.get('retry-after')
  if (!raw || !/^\d+$/.test(raw.trim())) return null
  const seconds = Number(raw.trim())
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : null
}

async function parseErrorResponse(response) {
  const headerRetryAfter = parseRetryAfterHeader(response)
  const fallback = {
    code: null,
    detail: null,
    fieldErrors: {},
    retryAfterSeconds: headerRetryAfter,
    requestId: null,
  }
  const type = response.headers.get('content-type') || ''
  if (!JSON_CONTENT_TYPE_RE.test(type)) {
    return new ApiError('http', response.status, fallback)
  }
  let payload
  try {
    payload = await response.json()
  } catch {
    return new ApiError('http', response.status, fallback)
  }
  const envelope = payload && typeof payload === 'object' ? (payload.error || payload) : null
  if (!envelope || typeof envelope !== 'object') {
    return new ApiError('http', response.status, fallback)
  }
  const code = typeof envelope.code === 'string' && envelope.code.trim().length > 0 ? envelope.code : null
  const detail = typeof envelope.message === 'string' && envelope.message.trim().length > 0 ? envelope.message : null
  const fieldErrors = {}
  if (envelope.fieldErrors && typeof envelope.fieldErrors === 'object' && !Array.isArray(envelope.fieldErrors)) {
    for (const [key, value] of Object.entries(envelope.fieldErrors)) {
      if (typeof value === 'string') fieldErrors[key] = value
    }
  }
  return new ApiError('http', response.status, {
    code,
    detail,
    fieldErrors,
    retryAfterSeconds: headerRetryAfter,
    requestId: typeof envelope.requestId === 'string' ? envelope.requestId : null,
  })
}

async function refreshAccessToken() {
  if (!sessionId) return false
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    try {
      const res = await fetch(resolveUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Session-ID': sessionId,
          [REQUEST_ID_HEADER_NAME]: generateRequestId(),
        },
        credentials: RAW_BASE_URL ? 'include' : 'same-origin',
        redirect: 'error',
      })
      if (!res.ok) {
        clearAuthSession()
        return false
      }
      const body = await res.json()
      const data = body && typeof body === 'object' && 'data' in body ? body.data : body
      if (!data?.accessToken) {
        clearAuthSession()
        return false
      }
      setAuthSession({ accessToken: data.accessToken, sessionId: data.sessionId || sessionId })
      return true
    } catch {
      clearAuthSession()
      return false
    } finally {
      refreshPromise = null
    }
  })()
  return refreshPromise
}

function resolveRequestBody({ json, formData, body }) {
  if (formData !== undefined && body !== undefined) {
    throw new TypeError('Specify at most one of formData or body')
  }
  const multipartInput = formData !== undefined ? formData : body
  if (multipartInput !== undefined) {
    if (typeof FormData === 'undefined' || !(multipartInput instanceof FormData)) {
      throw new TypeError('Multipart uploads require a FormData instance')
    }
    if (json !== undefined) {
      throw new TypeError('Cannot combine json and FormData payloads')
    }
    return { body: multipartInput, isFormData: true }
  }
  return { body: json === undefined ? undefined : JSON.stringify(json), isFormData: false }
}

export async function request(
  path,
  {
    method = 'GET',
    json,
    formData,
    body,
    headers: extraHeaders,
    signal,
    responseType = 'json',
    timeoutMs = DEFAULT_TIMEOUT_MS,
    _retried = false,
  } = {},
) {
  const url = resolveUrl(path)
  if (!SUPPORTED_RESPONSE_TYPES.has(responseType)) {
    throw new TypeError("Unsupported responseType; expected 'json' or 'blob'")
  }
  const upperMethod = String(method).toUpperCase()
  const resolved = resolveRequestBody({ json, formData, body })
  const headers = {
    Accept: responseType === 'blob' ? '*/*' : 'application/json',
  }
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`
  }
  if (extraHeaders && typeof extraHeaders === 'object' && !Array.isArray(extraHeaders)) {
    for (const [key, value] of Object.entries(extraHeaders)) {
      if (value === undefined || value === null) continue
      const lower = key.toLowerCase()
      if (resolved.isFormData && lower === 'content-type') continue
      headers[key] = String(value)
    }
  }
  if (!headers[REQUEST_ID_HEADER_NAME]) {
    headers[REQUEST_ID_HEADER_NAME] = generateRequestId()
  }
  if (!resolved.isFormData && resolved.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const effectiveTimeout = Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 0
  const timeoutController = effectiveTimeout > 0 && typeof AbortController !== 'undefined'
    ? new AbortController()
    : null
  let timedOut = false
  let timeoutHandle = null
  const onCallerAbort = () => timeoutController?.abort()
  if (timeoutController) {
    if (signal?.aborted) throw new ApiError('cancelled')
    signal?.addEventListener('abort', onCallerAbort, { once: true })
    timeoutHandle = setTimeout(() => {
      timedOut = true
      timeoutController.abort()
    }, effectiveTimeout)
  }
  const fetchSignal = timeoutController ? timeoutController.signal : signal

  try {
    if (signal?.aborted) throw new ApiError('cancelled')
    const response = await fetch(url, {
      method: upperMethod,
      headers,
      body: resolved.body,
      signal: fetchSignal,
      mode: RAW_BASE_URL ? 'cors' : 'same-origin',
      credentials: RAW_BASE_URL ? 'include' : 'same-origin',
      redirect: 'error',
    })

    if (response.status === 401 && !_retried && !path.startsWith('/api/v1/auth/')) {
      const refreshed = await refreshAccessToken()
      if (refreshed) {
        return request(path, {
          method,
          json,
          formData,
          body,
          headers: extraHeaders,
          signal,
          responseType,
          timeoutMs,
          _retried: true,
        })
      }
    }

    if (!response.ok) {
      throw await parseErrorResponse(response)
    }
    if (response.status === 204 || upperMethod === 'HEAD') return null
    if (responseType === 'blob') return await response.blob()

    const type = response.headers.get('content-type') || ''
    if (!JSON_CONTENT_TYPE_RE.test(type)) {
      throw new ApiError('format', response.status)
    }
    const payload = await response.json()
    if (payload && typeof payload === 'object' && 'success' in payload) {
      if (!payload.success) {
        const err = payload.error || {}
        throw new ApiError('http', response.status, {
          code: err.code || null,
          detail: err.message || null,
        })
      }
      return payload.data
    }
    return payload
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (timedOut) throw new ApiError('timeout')
    throw new ApiError(signal?.aborted ? 'cancelled' : 'network')
  } finally {
    if (timeoutHandle !== null) clearTimeout(timeoutHandle)
    signal?.removeEventListener('abort', onCallerAbort)
  }
}
