import { request } from './request.js';

export async function fetchPublicNotices({ signal } = {}) {
  return request('/api/v1/portal/notices', { method: 'GET', signal });
}

export async function fetchPublicNotice(id, { signal } = {}) {
  return request(`/api/v1/portal/notices/${encodeURIComponent(id)}`, { method: 'GET', signal });
}

export async function fetchPortalOfficials({ signal } = {}) {
  return request('/api/v1/portal/officials', { method: 'GET', signal });
}

export async function fetchPortalStats({ signal } = {}) {
  return request('/api/v1/portal/stats', { method: 'GET', signal });
}

export async function fetchDistrictTalukas({ signal } = {}) {
  return request('/api/v1/portal/gis/talukas', { method: 'GET', signal });
}

export async function fetchGisSummary({ signal } = {}) {
  return request('/api/v1/portal/gis/summary', { method: 'GET', signal });
}

export async function submitContactForm({ name, email, subject, message }) {
  return request('/api/v1/portal/contact', {
    method: 'POST',
    json: { name, email, subject, message }
  });
}
