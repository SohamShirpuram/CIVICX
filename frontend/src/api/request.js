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
    super(detail || defaultMessageForStatus(kind, status))
    this.name = 'ApiError'
    this.kind = kind
    this.status = status
    this.code = code
    this.fieldErrors = fieldErrors
    this.retryAfterSeconds = retryAfterSeconds
    this.requestId = requestId
  }
}

function defaultMessageForStatus(kind, status) {
  if (kind !== 'http') return kind
  switch (status) {
    case 400:
      return 'Invalid request. Please check your input and try again.'
    case 401:
      return 'Authentication required. Please sign in again.'
    case 403:
      return 'Request blocked by security policy (CSRF/origin check or insufficient permissions). Please refresh and try again.'
    case 404:
      return 'Requested resource was not found.'
    case 409:
      return 'This action conflicts with the current record state.'
    case 429:
      return 'Too many requests. Please wait a moment and try again.'
    default:
      return status >= 500
        ? 'Service temporarily unavailable. Please try again shortly.'
        : `Request failed (HTTP ${status}).`
  }
}

const CSRF_ENDPOINT = '/api/v1/auth/csrf'
const CSRF_HEADER_NAME = 'X-CSRF-TOKEN'
const REQUEST_ID_HEADER_NAME = 'X-Request-Id'
const DEFAULT_TIMEOUT_MS = 30000
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])
const SUPPORTED_RESPONSE_TYPES = new Set(['json', 'blob'])
const JSON_CONTENT_TYPE_RE = /^application\/(?:[\w.-]+\+)?json(?:;|$)/i

const RAW_BASE_URL = (import.meta?.env?.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '')

// Stored strictly in JS memory; never persisted to localStorage, sessionStorage, or URLs.
let accessToken = null
let sessionId = null
let refreshPromise = null
let csrfToken = null
let csrfGeneration = 0
let csrfBootstrapPromise = null

const SESSION_ID_KEY = 'jana_sid'

function readStoredSessionId() {
  try {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(SESSION_ID_KEY) : null
  } catch {
    return null
  }
}

export function setAuthSession({ accessToken: token, sessionId: sid }) {
  accessToken = typeof token === 'string' && token.length > 0 ? token : null
  sessionId = typeof sid === 'string' && sid.length > 0 ? sid : null
  try {
    if (typeof sessionStorage !== 'undefined') {
      if (sessionId) sessionStorage.setItem(SESSION_ID_KEY, sessionId)
      else sessionStorage.removeItem(SESSION_ID_KEY)
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function clearAuthSession() {
  accessToken = null
  sessionId = null
  refreshPromise = null
  try {
    if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(SESSION_ID_KEY)
  } catch {
    // Ignore storage errors
  }
  clearCsrfToken()
}

export function hasAuthSession() {
  return Boolean(accessToken)
}

export function getSessionId() {
  return sessionId || readStoredSessionId()
}

export function clearCsrfToken() {
  csrfGeneration += 1
  csrfToken = null
  csrfBootstrapPromise = null
}

/**
 * Safe idempotent readiness check for Render Free cold starts.
 * Never retries non-idempotent POST registration or OTP requests.
 */
export async function waitForBackendReady({ onWakingUp, signal } = {}) {
  const delays = [1000, 2000, 4000]
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    if (signal?.aborted) throw new ApiError('cancelled')
    try {
      const res = await fetch(resolveUrl('/actuator/health'), {
        method: 'GET',
        headers: { Accept: 'application/json' },
        mode: RAW_BASE_URL ? 'cors' : 'same-origin',
        credentials: RAW_BASE_URL ? 'include' : 'same-origin',
        signal,
      })
      if (res.ok) return true
    } catch {
      // Transient cold-start wake-up error
    }
    if (attempt < delays.length) {
      if (onWakingUp) onWakingUp(attempt + 1)
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]))
    }
  }
  return false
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

async function fetchCsrfToken(requestGeneration) {
  let response
  try {
    response = await fetch(resolveUrl(CSRF_ENDPOINT), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      mode: RAW_BASE_URL ? 'cors' : 'same-origin',
      credentials: RAW_BASE_URL ? 'include' : 'same-origin',
      redirect: 'error',
    })
  } catch {
    throw new ApiError('network')
  }
  if (!response.ok) throw await parseErrorResponse(response)
  const payload = await response.json()
  const data = payload && typeof payload === 'object' && 'data' in payload ? payload.data : payload
  if (!data || typeof data.token !== 'string' || data.token.trim().length === 0) {
    throw new ApiError('format', response.status)
  }
  if (requestGeneration === csrfGeneration) {
    csrfToken = data.token
  }
  return data.token
}

async function ensureCsrfToken(signal) {
  if (signal?.aborted) throw new ApiError('cancelled')
  if (csrfToken) return csrfToken
  if (!csrfBootstrapPromise) {
    const requestGeneration = csrfGeneration
    const pending = fetchCsrfToken(requestGeneration).finally(() => {
      if (csrfBootstrapPromise === pending) csrfBootstrapPromise = null
    })
    csrfBootstrapPromise = pending
  }
  const activePromise = csrfBootstrapPromise
  if (!signal) return activePromise
  return new Promise((resolve, reject) => {
    const onAbort = () => reject(new ApiError('cancelled'))
    signal.addEventListener('abort', onAbort, { once: true })
    activePromise.then(resolve, reject).finally(() => {
      signal.removeEventListener('abort', onAbort)
    })
  })
}

async function refreshAccessToken() {
  const sid = getSessionId()
  if (!sid) return false
  if (refreshPromise) return refreshPromise
  refreshPromise = (async () => {
    try {
      const token = await ensureCsrfToken()
      const res = await fetch(resolveUrl('/api/v1/auth/refresh'), {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Session-ID': sid,
          [CSRF_HEADER_NAME]: token,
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
      setAuthSession({ accessToken: data.accessToken, sessionId: data.sessionId || sid })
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

export async function tryRestoreSession() {
  if (accessToken) return true
  return refreshAccessToken()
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
      if (lower === 'x-csrf-token' || lower === 'x-xsrf-token') continue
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
    if (MUTATING_METHODS.has(upperMethod)) {
      headers[CSRF_HEADER_NAME] = await ensureCsrfToken(fetchSignal)
    }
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
      if (response.status === 401 || response.status === 403) {
        clearCsrfToken()
      }
      throw await parseErrorResponse(response)
    }
    if (response.status === 204 || upperMethod === 'HEAD') return null
    if (responseType === 'blob') return await response.blob()

    const type = response.headers.get('content-type') || ''
    if (!JSON_CONTENT_TYPE_RE.test(type)) {
      throw new ApiError('format', response.status)
    }
    let payload
    try {
      payload = await response.json()
    } catch (error) {
      if (error instanceof SyntaxError) throw new ApiError('format', response.status)
      throw error
    }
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
