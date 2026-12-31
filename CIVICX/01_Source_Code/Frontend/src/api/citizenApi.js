import { ApiError, clearAuthSession, hasAuthSession, request, setAuthSession, tryRestoreSession } from './request.js';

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
    const restored = await tryRestoreSession();
    if (!restored) {
      return { authenticated: false, actor: null, role: null };
    }
  }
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
    clearAuthSession();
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

async function resolveMasterDataForDraft(payload = {}) {
  const [municipalities, categories] = await Promise.all([
    request('/api/v1/reference/municipalities', { method: 'GET' }),
    request('/api/v1/reference/categories', { method: 'GET' })
  ]);
  const muni = Array.isArray(municipalities) && municipalities.length > 0 ? municipalities[0] : null;
  if (!muni?.id) {
    throw new ApiError('http', 503, { code: 'MUNICIPALITY_UNAVAILABLE', detail: 'Municipal master data is unavailable.' });
  }
  const wards = await request(`/api/v1/reference/wards?municipalityCode=${encodeURIComponent(muni.code || 'NWMC')}`, {
    method: 'GET'
  });
  const wardQuery = String(payload.wardId || payload.locationText || '').toLowerCase();
  const matchedWard = (Array.isArray(wards) ? wards : []).find((w) =>
    w.id === payload.wardId ||
    (wardQuery && (String(w.name || '').toLowerCase().includes(wardQuery) || String(w.code || '').toLowerCase() === wardQuery))
  ) || (Array.isArray(wards) ? wards[0] : null);

  const subCat = String(payload.subCategoryCode || '').toLowerCase();
  const dept = String(payload.departmentCode || '').toLowerCase();
  const matchedCat = (Array.isArray(categories) ? categories : []).find((c) =>
    c.id === payload.categoryId ||
    (subCat && (String(c.code || '').toLowerCase() === subCat || String(c.nameEn || '').toLowerCase().includes(subCat))) ||
    (dept && String(c.departmentCode || '').toLowerCase() === dept)
  ) || (Array.isArray(categories) ? categories[0] : null);

  const rawLang = String(payload.language || 'en').toUpperCase();
  const lang = ['EN', 'HI', 'MR'].includes(rawLang) ? rawLang : 'EN';
  const desc = String(payload.description || payload.rawText || '').trim();
  const title = String(payload.title || `${matchedCat?.nameEn || 'Municipal'} complaint${payload.locationText ? ` - ${payload.locationText}` : ''}`).slice(0, 180);

  return {
    municipalityId: payload.municipalityId || muni.id,
    wardId: payload.wardId || matchedWard?.id,
    categoryId: payload.categoryId || matchedCat?.id,
    title,
    description: desc || title,
    locationText: String(payload.locationText || '').trim() || null,
    language: lang
  };
}

export async function createComplaintDraft(payload) {
  const mapped = await resolveMasterDataForDraft(payload);
  const view = await request('/api/v1/citizen/complaints/drafts', {
    method: 'POST',
    json: mapped
  });
  return { ...view, draftId: view?.id || view?.draftId, version: view?.version ?? 0 };
}

export async function patchComplaintDraft(draftId, payload) {
  const mapped = await resolveMasterDataForDraft(payload);
  const view = await request(`/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}`, {
    method: 'PATCH',
    json: {
      version: payload?.version ?? 0,
      wardId: mapped.wardId,
      categoryId: mapped.categoryId,
      title: mapped.title,
      description: mapped.description,
      locationText: mapped.locationText
    }
  });
  return { ...view, draftId: view?.id || view?.draftId || draftId, version: view?.version ?? 0 };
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

export async function confirmDraft(draftId, payload = {}, idempotencyKey = generateIdempotencyKey()) {
  const version = typeof payload?.version === 'number' ? payload.version : 0;
  return request(
    `/api/v1/citizen/complaints/drafts/${encodeURIComponent(draftId)}/confirm`,
    {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      json: { version }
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

export async function queryAssistant({
  message,
  language = 'English',
  state = 'GREETING',
  intent = null,
  history = [],
  collected = {},
  sessionId = null
} = {}) {
  return request('/api/v1/guru/chat', {
    method: 'POST',
    json: { sessionId, message, language, state, intent, history, collected }
  });
}

async function ensureGuestOrUserSession() {
  if (hasAuthSession()) return;
  const session = await createGuestSession();
  if (session?.accessToken) {
    setAuthSession({ accessToken: session.accessToken, sessionId: session.sessionId });
  }
}

export async function submitGuruComplaint(collected = {}, language = 'English') {
  await ensureGuestOrUserSession();
  const [municipalities, categories] = await Promise.all([
    request('/api/v1/reference/municipalities', { method: 'GET' }),
    request('/api/v1/reference/categories', { method: 'GET' })
  ]);
  const muni = Array.isArray(municipalities) && municipalities.length > 0 ? municipalities[0] : null;
  if (!muni?.id) {
    throw new ApiError('http', 503, { code: 'MUNICIPALITY_UNAVAILABLE', detail: 'Municipal master data is unavailable.' });
  }
  const wards = await request(`/api/v1/reference/wards?municipalityCode=${encodeURIComponent(muni.code || 'NWMC')}`, {
    method: 'GET'
  });
  const wardQuery = String(collected.wardName || collected.locality || '').toLowerCase();
  const matchedWard = (Array.isArray(wards) ? wards : []).find((w) =>
    wardQuery && (String(w.name || '').toLowerCase().includes(wardQuery) || String(w.code || '').toLowerCase() === wardQuery)
  ) || (Array.isArray(wards) ? wards[0] : null);

  const catQuery = String(collected.categoryCode || collected.categoryName || '').toLowerCase();
  const matchedCat = (Array.isArray(categories) ? categories : []).find((c) =>
    catQuery && (
      String(c.code || '').toLowerCase() === catQuery ||
      String(c.nameEn || '').toLowerCase().includes(catQuery)
    )
  ) || (Array.isArray(categories) ? categories[0] : null);

  if (!matchedWard?.id || !matchedCat?.id) {
    throw new ApiError('http', 422, { code: 'MASTER_DATA_MISSING', detail: 'Could not resolve ward or category.' });
  }

  const locality = collected.locality || matchedWard.name || '';
  const landmark = collected.landmark ? `Near ${collected.landmark}` : '';
  const duration = collected.duration ? `Duration: ${collected.duration}` : '';
  const locationText = [locality, landmark].filter(Boolean).join(', ');
  const title = (collected.title || `${matchedCat.nameEn || 'Municipal'} complaint${locality ? ` in ${locality}` : ''}`).slice(0, 180);
  const description = [collected.description || title, locationText, duration].filter(Boolean).join(' | ');

  return request('/api/v1/grievances', {
    method: 'POST',
    headers: { 'Idempotency-Key': generateIdempotencyKey() },
    json: {
      municipalityId: muni.id,
      wardId: matchedWard.id,
      categoryId: matchedCat.id,
      title,
      description,
      locationText,
      severity: ['MINOR', 'MODERATE', 'MAJOR', 'CRITICAL'].includes(String(collected.urgency || '').toUpperCase())
        ? String(collected.urgency).toUpperCase()
        : 'MODERATE',
      language: languageToCode(language).toUpperCase()
    }
  });
}

export async function submitGuruApplication(collected = {}) {
  await ensureGuestOrUserSession();
  const serviceTypes = await request('/api/v1/applications/service-types', { method: 'GET' });
  const svcQuery = String(collected.serviceCode || collected.serviceName || '').toLowerCase();
  const matchedSvc = (Array.isArray(serviceTypes) ? serviceTypes : []).find((s) =>
    svcQuery && (
      String(s.code || '').toLowerCase() === svcQuery ||
      String(s.nameEn || '').toLowerCase().includes(svcQuery)
    )
  ) || (Array.isArray(serviceTypes) ? serviceTypes[0] : null);
  if (!matchedSvc?.id || !matchedSvc?.municipalityId) {
    throw new ApiError('http', 422, { code: 'SERVICE_TYPE_MISSING', detail: 'Could not resolve municipal application service type.' });
  }
  const draft = await request('/api/v1/applications', {
    method: 'POST',
    json: {
      municipalityId: matchedSvc.municipalityId,
      serviceTypeId: matchedSvc.id,
      formData: JSON.stringify(collected.formFields || collected)
    }
  });
  return request(`/api/v1/applications/${encodeURIComponent(draft.id)}/submit`, {
    method: 'POST',
    headers: { 'Idempotency-Key': generateIdempotencyKey() }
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
  try {
    const status = await request('/api/v1/guru/status', { method: 'GET', signal });
    const configured = Boolean(status?.providerConfigured);
    return {
      enabled: configured,
      guruAiEnabled: configured,
      chatbotEnabled: configured,
      reachable: Boolean(status?.reachable),
      provider: status?.provider || null,
      model: status?.model || null,
      voiceEnabled: false,
      embeddingsEnabled: false,
      supportedTasks: configured ? ['CHAT', 'CLASSIFY_COMPLAINT', 'DETECT_LANGUAGE'] : [],
      unsupportedTasks: ['PROCESS_AUDIO', 'GENERATE_EMBEDDING']
    };
  } catch {
    return {
      enabled: false,
      guruAiEnabled: false,
      chatbotEnabled: false,
      reachable: false,
      provider: null,
      model: null,
      voiceEnabled: false,
      embeddingsEnabled: false,
      supportedTasks: [],
      unsupportedTasks: ['CHAT', 'PROCESS_AUDIO', 'GENERATE_EMBEDDING']
    };
  }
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
