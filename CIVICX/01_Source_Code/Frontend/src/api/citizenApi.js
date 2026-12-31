import { ApiError, clearAuthSession, hasAuthSession, request, setAuthSession } from './request.js';

export function languageToCode(language = 'English') {
  if (language === 'Hindi' || language === 'hi') return 'hi';
  if (language === 'Marathi' || language === 'mr') return 'mr';
  return 'en';
}

export function codeToLanguage(code = 'en') {
  if (code === 'hi') return 'Hindi';
  if (code === 'mr') return 'Marathi';
  return 'English';
}

export function getApiErrorMessage(err, fallback = 'Request failed. Please try again.') {
  if (!err) return fallback;
  if (err.kind === 'network') return 'Unable to reach the server. Please check your internet connection and verify the backend is running.';
  if (err.kind === 'timeout') return 'The request timed out. Please check your complaint status before retrying to avoid duplicate actions.';
  if (err.kind === 'cancelled') return 'Request cancelled.';
  const base = err.message && err.message !== err.code ? err.message : (err.code || fallback);
  if (err.fieldErrors && typeof err.fieldErrors === 'object') {
    const details = Object.entries(err.fieldErrors)
      .filter(([, val]) => Boolean(val))
      .map(([field, val]) => `${field}: ${val}`);
    if (details.length > 0) {
      return `${base} (${details.join(', ')})`;
    }
  }
  return base;
}

// --- Session, Citizen Auth, OTP & Password Recovery (GURU V3 /api/v1/auth/**) ---

export async function fetchSession({ signal } = {}) {
  if (!hasAuthSession()) {
    return { authenticated: false, actor: null, role: null };
  }
  try {
    const actor = await request('/api/v1/auth/me', { method: 'GET', signal });
    const roles = Array.isArray(actor?.roles) ? actor.roles : [];
    const primaryRole = roles.includes('SUPER_ADMIN') || roles.includes('MUNICIPAL_ADMIN') || roles.includes('SECURITY_ADMIN')
      ? 'ROLE_ADMIN'
      : roles.includes('DEPARTMENT_HEAD') || roles.includes('SECTION_HEAD')
        ? 'ROLE_SUPERVISOR'
        : roles.includes('OFFICER')
          ? 'ROLE_OFFICER'
          : 'ROLE_CITIZEN';
    return { authenticated: true, actor, role: primaryRole };
  } catch {
    return { authenticated: false, actor: null, role: null };
  }
}

export async function logoutSession() {
  try {
    await request('/api/v1/auth/logout', { method: 'POST' });
  } finally {
    clearAuthSession();
  }
}

export async function logoutAllSessions() {
  try {
    await request('/api/v1/auth/logout-all', { method: 'POST' });
  } finally {
    clearAuthSession();
  }
}

export async function signupCitizen({ email, password }) {
  return request('/api/v1/auth/citizen/register', {
    method: 'POST',
    json: { email, password }
  });
}

export async function loginCitizen({ identifier, password, rememberMe = false }) {
  const data = await request('/api/v1/auth/citizen/login', {
    method: 'POST',
    json: { email: identifier, password, rememberMe, device: 'Browser' }
  });
  setAuthSession({ accessToken: data?.accessToken, sessionId: data?.sessionId });
  return data;
}

export async function listActiveSessions({ signal } = {}) {
  return request('/api/v1/auth/sessions', { method: 'GET', signal });
}

export async function revokeSessionById(sessionId) {
  return request(`/api/v1/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' });
}

export async function fetchAuthCapabilities({ signal } = {}) {
  return request('/api/v1/auth/capabilities', { method: 'GET', signal });
}

export async function createGuestSession() {
  return request('/api/v1/auth/guest/session', { method: 'POST' });
}

export async function changePassword({ currentPassword, newPassword }) {
  return request('/api/v1/auth/password/change', {
    method: 'POST',
    json: { currentPassword, newPassword }
  });
}

export async function enrollTotp() {
  return request('/api/v1/auth/mfa/totp/enroll', { method: 'POST' });
}

export async function confirmTotp({ code }) {
  return request('/api/v1/auth/mfa/totp/confirm', {
    method: 'POST',
    json: { code }
  });
}

export async function regenerateRecoveryCodes({ currentPassword }) {
  return request('/api/v1/auth/mfa/recovery/regenerate', {
    method: 'POST',
    json: { currentPassword }
  });
}

// --- Profile (§6.3) ---

export async function fetchProfile({ signal } = {}) {
  return request('/api/v1/citizen/profile', { method: 'GET', signal });
}

export async function updateProfile(payload) {
  return request('/api/v1/citizen/profile', { method: 'PATCH', json: payload });
}

export async function uploadProfilePhoto(file) {
  const body = new FormData();
  body.append('file', file);
  return request('/api/v1/citizen/profile/photo', { method: 'POST', body });
}

export async function deleteProfilePhoto() {
  return request('/api/v1/citizen/profile/photo', { method: 'DELETE' });
}

export async function fetchProfilePhotoBlob({ signal } = {}) {
  return request('/api/v1/citizen/profile/photo', {
    method: 'GET',
    responseType: 'blob',
    signal
  });
}

// --- Intake, Drafts & Confirmation (§7.1) ---

export async function transcribeAudio() {
  throw new ApiError('unsupported', 501, {
    code: 'AI_DISABLED',
    detail: 'Voice transcription is disabled while GURU_AI_ENABLED=false; use manual entry.'
  });
}

export async function submitGrievance(payload, idempotencyKey = generateIdempotencyKey()) {
  return request('/api/v1/grievances', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    json: payload
  });
}

export async function fetchQueuePosition(grievanceId, { signal } = {}) {
  return request(`/api/v1/grievances/${encodeURIComponent(grievanceId)}/queue-position`, {
    method: 'GET',
    signal
  });
}

export async function trackGuestComplaint({ publicRef, guestToken }) {
  return request('/api/v1/guest/grievances/track', {
    method: 'POST',
    json: { publicRef, guestToken }
  });
}

export async function createComplaintDraft(payload) {
  return request('/api/v1/citizen/complaints/drafts', {
    method: 'POST',
    json: payload
  });
}

export async function patchComplaintDraft(draftId, payload) {
  return request(`/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}`, {
    method: 'PATCH',
    json: payload
  });
}

export async function uploadDraftAttachments(draftId, files) {
  const body = new FormData();
  for (const file of files) {
    body.append('files', file);
  }
  return request(
    `/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}/attachments`,
    { method: 'POST', body }
  );
}

export async function deleteDraftAttachment(draftId, attachmentId) {
  return request(
    `/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}/attachments/${encodeURIComponent(attachmentId)}`,
    { method: 'DELETE' }
  );
}

export function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function confirmDraft(draftId, payload, idempotencyKey = generateIdempotencyKey()) {
  return request(
    `/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}/confirm`,
    {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      json: payload
    }
  );
}

// --- Tracking, History, Feedback & Assistant (§7.2) ---

export async function fetchCitizenComplaints({ page = 0, size = 20, status = '', signal } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (status) params.set('status', status);
  return request(`/api/v1/citizen/complaints?${params.toString()}`, { method: 'GET', signal });
}

export async function fetchComplaintDetail(referenceId, { signal } = {}) {
  return request(
    `/api/v1/tracking/citizen/${encodeURIComponent(referenceId.trim())}`,
    { method: 'GET', signal }
  );
}

export async function fetchComplaintHistory(grievanceId, { signal } = {}) {
  return request(
    `/api/v1/citizen/complaints/${encodeURIComponent(grievanceId)}/history`,
    { method: 'GET', signal }
  );
}

export async function uploadCitizenDocument(resourceId, file, documentType = 'GRIEVANCE_ATTACHMENT') {
  const body = new FormData();
  body.append('resourceId', resourceId);
  body.append('documentType', documentType);
  body.append('file', file);
  return request('/api/v1/citizen/documents', { method: 'POST', body });
}

export async function fetchComplaintAttachmentBlob(documentId, { signal } = {}) {
  return request(
    `/api/v1/citizen/documents/${encodeURIComponent(documentId)}`,
    { method: 'GET', responseType: 'blob', signal }
  );
}

// --- Pipeline B: Municipal Document Applications & OCR Verification ---

export async function fetchApplicationServiceTypes({ municipalityId, signal } = {}) {
  const qs = municipalityId ? `?municipalityId=${encodeURIComponent(municipalityId)}` : '';
  return request(`/api/v1/applications/service-types${qs}`, { method: 'GET', signal });
}

export async function createMunicipalApplication({ municipalityId, serviceTypeId, formData = '{}' }) {
  return request('/api/v1/applications', {
    method: 'POST',
    json: { municipalityId, serviceTypeId, formData: typeof formData === 'string' ? formData : JSON.stringify(formData) }
  });
}

export async function fetchCitizenApplications({ signal } = {}) {
  return request('/api/v1/applications', { method: 'GET', signal });
}

export async function fetchCitizenApplicationDetail(applicationId, { signal } = {}) {
  return request(`/api/v1/applications/${encodeURIComponent(applicationId)}`, { method: 'GET', signal });
}

export async function uploadApplicationDocument(applicationId, file, documentType = 'IDENTITY_PROOF') {
  const body = new FormData();
  body.append('file', file);
  return request(
    `/api/v1/applications/${encodeURIComponent(applicationId)}/documents?documentType=${encodeURIComponent(documentType)}`,
    { method: 'POST', body }
  );
}

export async function verifyApplicationDocuments(applicationId) {
  return request(`/api/v1/applications/${encodeURIComponent(applicationId)}/verify-documents`, {
    method: 'POST'
  });
}

export async function fetchAiCapabilities({ signal } = {}) {
  return request('/api/v1/ai/capabilities', { method: 'GET', signal });
}

export async function classifyComplaintWithGuru(complaint) {
  return request('/api/v1/ai/classify', {
    method: 'POST',
    json: { complaint }
  });
}

export async function dispatchGuruAiTask(task, complaint) {
  return request('/api/v1/ai/dispatch', {
    method: 'POST',
    json: { task, complaint }
  });
}

export async function submitIdempotentGrievance(payload) {
  return request('/api/v1/citizen/grievances/idempotent', {
    method: 'POST',
    json: payload
  });
}

export async function submitCitizenResolutionVerdict(grievanceId, { satisfied, disputeReason = '' }) {
  return request(`/api/v1/citizen/grievances/${encodeURIComponent(grievanceId)}/verdict`, {
    method: 'POST',
    json: { satisfied, disputeReason }
  });
}

export async function submitComplaintFeedback() {
  throw new ApiError('unsupported', 501, {
    code: 'UNSUPPORTED_IN_V3',
    detail: 'Post-resolution citizen feedback endpoint is not enabled in GURU V3.'
  });
}

export async function queryAssistant() {
  throw new ApiError('unsupported', 501, {
    code: 'AI_DISABLED',
    detail: 'Conversational AI chat is currently unavailable. Please submit your complaint using the form or track an existing grievance.'
  });
}

export async function fetchCategoryMaster({ municipalityId, signal } = {}) {
  const qs = municipalityId ? `?municipalityId=${encodeURIComponent(municipalityId)}` : '';
  return request(`/api/v1/categories${qs}`, { method: 'GET', signal });
}

export async function fetchActivePolicySummary({ signal } = {}) {
  return request('/api/v1/reference/policy/active', { method: 'GET', signal });
}

export async function submitComplaintPolicyAnswers(referenceId, { categoryId = null, taluka = null, answers = {} }) {
  const payload = { answers };
  if (categoryId) payload.categoryId = categoryId;
  if (taluka) payload.taluka = taluka;
  return request(
    `/api/v1/citizen/complaints/${encodeURIComponent(referenceId)}/policy-answers`,
    { method: 'POST', json: payload }
  );
}

// --- Citizen Notifications & Resolution 7-Day Response ---

export async function fetchCitizenNotifications({ signal } = {}) {
  return request('/api/v1/citizen/notifications', { method: 'GET', signal });
}

export async function markNotificationRead(notificationId) {
  return request(`/api/v1/citizen/notifications/${encodeURIComponent(notificationId)}/read`, {
    method: 'POST'
  });
}

export async function respondToComplaintResolution(referenceId, { action, remarks = '' }) {
  return request(
    `/api/v1/citizen/complaints/${encodeURIComponent(referenceId)}/resolution-response`,
    { method: 'POST', json: { action, remarks } }
  );
}

export async function fetchResolutionEvidenceBlob(referenceId, evidenceId, { signal } = {}) {
  return request(
    `/api/v1/citizen/complaints/${encodeURIComponent(referenceId)}/resolution-evidence/${encodeURIComponent(evidenceId)}`,
    { method: 'GET', responseType: 'blob', signal }
  );
}

// --- Integrated Portal & GURU AI Adapters ---

export async function fetchCitizenOpenDraft(draftId, { signal } = {}) {
  return request(`/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}`, {
    method: 'GET',
    signal
  });
}

export async function fetchPublicNotices({ category = '', signal } = {}) {
  const qs = category ? `?category=${encodeURIComponent(category)}` : '';
  return request(`/api/v1/portal/notices${qs}`, { method: 'GET', signal });
}

export async function fetchPublicNoticeDetail(noticeId, { signal } = {}) {
  return request(`/api/v1/portal/notices/${encodeURIComponent(noticeId)}`, {
    method: 'GET',
    signal
  });
}

export async function fetchGuruStatus({ signal } = {}) {
  const caps = await request('/api/v1/ai/capabilities', { method: 'GET', signal });
  return {
    enabled: Boolean(caps?.guruAiEnabled),
    guruAiEnabled: Boolean(caps?.guruAiEnabled),
    chatbotEnabled: Boolean(caps?.chatbotEnabled),
    voiceEnabled: Boolean(caps?.voiceEnabled),
    embeddingsEnabled: Boolean(caps?.embeddingsEnabled),
    supportedTasks: Array.isArray(caps?.supportedTasks) ? caps.supportedTasks : [],
    unsupportedTasks: Array.isArray(caps?.unsupportedTasks) ? caps.unsupportedTasks : []
  };
}

export async function startGuruConversation() {
  throw new ApiError('unsupported', 501, {
    code: 'GURU_CHAT_DISABLED',
    detail: 'GURU conversational chat is disabled until the Hugging Face Space exposes a /chat endpoint.'
  });
}

export async function sendGuruMessage() {
  throw new ApiError('unsupported', 501, {
    code: 'GURU_CHAT_DISABLED',
    detail: 'GURU conversational chat is disabled until the Hugging Face Space exposes a /chat endpoint.'
  });
}

export async function endGuruConversation() {
  return { ended: true };
}

export async function verifyCitizenDocument() {
  throw new ApiError('unsupported', 503, {
    code: 'DOCUMENT_UPLOAD_DISABLED',
    detail: 'Document upload and verification are disabled until ClamAV malware scanning is enabled.'
  });
}

export async function submitDocumentCorrections() {
  throw new ApiError('unsupported', 503, {
    code: 'DOCUMENT_UPLOAD_DISABLED',
    detail: 'Document upload and verification are disabled until ClamAV malware scanning is enabled.'
  });
}
