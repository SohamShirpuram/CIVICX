import { request, setAuthSession } from './request.js';

export async function activateStaff({ token, password, admin = false }) {
  return request('/api/v1/auth/officer/activate', {
    method: 'POST',
    json: { inviteToken: token, password, admin }
  });
}

export async function confirmInitialStaffTotp({ email, password, code }) {
  return request('/api/v1/auth/mfa/totp/confirm-initial', {
    method: 'POST',
    json: { email, password, code }
  });
}

export async function loginStaff({ email, password, mfaCode }) {
  const data = await request('/api/v1/auth/privileged/login', {
    method: 'POST',
    json: { email, password, mfaCode, device: 'Browser' }
  });
  setAuthSession({ accessToken: data?.accessToken, sessionId: data?.sessionId });
  return data;
}

// --- Officer / Supervisor Workflow (§8.2 - §8.4) ---

export async function fetchOfficerComplaints({ assignmentId, signal } = {}) {
  const qs = assignmentId ? `?assignmentId=${encodeURIComponent(assignmentId)}` : '';
  return request(`/api/v1/officer/complaints${qs}`, { method: 'GET', signal });
}

export async function fetchOfficerComplaintDetail(grievanceId, { signal } = {}) {
  return request(`/api/v1/grievances/${encodeURIComponent(grievanceId)}`, { method: 'GET', signal });
}

export async function assignOfficerComplaint(grievanceId, assignmentId) {
  return request(`/api/v1/officer/complaints/${encodeURIComponent(grievanceId)}/assign`, {
    method: 'POST',
    json: { assignmentId }
  });
}

export async function updateOfficerComplaintStatus(grievanceId, { targetState, reason }) {
  return request(`/api/v1/officer/complaints/${encodeURIComponent(grievanceId)}/transition`, {
    method: 'POST',
    json: { targetState, reason }
  });
}

export async function addOfficerComplaintNote(grievanceId, { assignmentId, visibility = 'INTERNAL', content }) {
  return request(`/api/v1/officer/complaints/${encodeURIComponent(grievanceId)}/notes`, {
    method: 'POST',
    json: { assignmentId, visibility, content }
  });
}

export async function fetchOfficerAttachmentBlob(documentId, { signal } = {}) {
  return request(
    `/api/v1/officer/documents/${encodeURIComponent(documentId)}`,
    { method: 'GET', responseType: 'blob', signal }
  );
}

export async function fetchOfficerResolutionEvidenceBlob(documentId, { signal } = {}) {
  return fetchOfficerAttachmentBlob(documentId, { signal });
}

export async function submitHumanReviewDecision(grievanceId, { decision = 'UNDER_REVIEW', reason = 'Human review recorded' } = {}) {
  const targetState = decision === 'REJECT' ? 'REJECTED' : 'UNDER_REVIEW';
  return updateOfficerComplaintStatus(grievanceId, { targetState, reason });
}

export async function resolveOfficerComplaintWithEvidence(grievanceId, { remarks = 'Resolved by officer' } = {}) {
  return updateOfficerComplaintStatus(grievanceId, { targetState: 'RESOLVED', reason: remarks });
}

export async function fetchOfficerAnalyticsSummary({ municipalityId, signal } = {}) {
  return request(`/api/v1/analytics/municipality/${encodeURIComponent(municipalityId)}`, {
    method: 'GET',
    signal
  });
}

export async function provisionStaffAccount(payload) {
  return request('/api/v1/auth/officer/provision', {
    method: 'POST',
    json: payload
  });
}

export async function verifySecurityAuditChain({ signal } = {}) {
  return request('/api/v1/admin/security/audit-chain/verify', { method: 'GET', signal });
}

export async function fetchSecurityDetections({ limit = 25, signal } = {}) {
  return request(`/api/v1/admin/security/detections?limit=${encodeURIComponent(String(limit))}`, {
    method: 'GET',
    signal
  });
}

export async function fetchIncidents({ page = 0, size = 20, signal } = {}) {
  return request(`/api/v1/officer/incidents?page=${page}&size=${size}`, { method: 'GET', signal });
}

export async function createIncidentGroup(payload) {
  return request('/api/v1/officer/incidents', {
    method: 'POST',
    json: payload
  });
}

export async function resolveIncidentGroup(groupId, payload) {
  return request(`/api/v1/officer/incidents/${encodeURIComponent(groupId)}/resolve`, {
    method: 'POST',
    json: payload
  });
}

export async function fetchOfficerApplications({ municipalityId, signal } = {}) {
  return request(`/api/v1/officer/applications?municipalityId=${encodeURIComponent(municipalityId)}`, {
    method: 'GET',
    signal
  });
}

export async function decideOfficerApplication(applicationId, { decision, reason }) {
  return request(`/api/v1/officer/applications/${encodeURIComponent(applicationId)}/decision`, {
    method: 'POST',
    json: { decision, reason }
  });
}

// --- Unified Multi-Department Portal APIs (Officer, Admin, Collector) ---

export async function fetchOfficerDashboard({ signal } = {}) {
  return request('/api/v1/officer/dashboard', { method: 'GET', signal });
}

export async function fetchAdminDashboard({ range = '30d', signal } = {}) {
  return request(`/api/v1/admin/dashboard?range=${encodeURIComponent(range)}`, { method: 'GET', signal });
}

export async function fetchAdminDepartments({ signal } = {}) {
  return request('/api/v1/admin/departments', { method: 'GET', signal });
}

export async function createAdminDepartment({ code, name, description = '' }) {
  return request('/api/v1/admin/departments', { method: 'POST', json: { code, name, description } });
}

export async function toggleAdminDepartmentStatus(id, active) {
  return request(`/api/v1/admin/departments/${encodeURIComponent(id)}/status`, { method: 'PATCH', json: { active } });
}

export async function fetchAdminOfficers({ signal } = {}) {
  return request('/api/v1/admin/officers', { method: 'GET', signal });
}

export async function fetchCollectorDashboard({ signal } = {}) {
  return request('/api/v1/collector/dashboard', { method: 'GET', signal });
}

export async function fetchCollectorEscalations({ signal } = {}) {
  return request('/api/v1/collector/escalations', { method: 'GET', signal });
}

export async function fetchSlaAlerts({ signal } = {}) {
  return request('/api/v1/officer/sla/alerts', { method: 'GET', signal });
}

export async function fetchWardAnalytics({ signal } = {}) {
  return request('/api/v1/officer/analytics/wards', { method: 'GET', signal });
}

export async function fetchAssignableOfficers({ departmentCode = '', signal } = {}) {
  const suffix = departmentCode ? `?departmentCode=${encodeURIComponent(departmentCode)}` : '';
  return request(`/api/v1/officer/assignable-officers${suffix}`, { method: 'GET', signal });
}

export async function fetchOfficerWorkOrders({ signal } = {}) {
  return request('/api/v1/officer/work-orders', { method: 'GET', signal });
}

export async function fetchOfficerNotifications({ signal } = {}) {
  return request('/api/v1/officer/notifications', { method: 'GET', signal });
}

// --- Admin Management & Organizer Datasets (§8.5) ---

export async function fetchAdminUsers({ page = 0, size = 20, signal } = {}) {
  return request(`/api/v1/admin/users?page=${page}&size=${size}`, { method: 'GET', signal });
}

export async function createAdminUser(payload) {
  return request('/api/v1/admin/users', { method: 'POST', json: payload });
}

export async function reissueAdminActivation(staffId, { version, reason }) {
  return request(`/api/v1/admin/users/${encodeURIComponent(staffId)}/activation/reissue`, {
    method: 'POST',
    json: { version, reason }
  });
}

export async function updateAdminUser(staffId, payload) {
  return request(`/api/v1/admin/users/${encodeURIComponent(staffId)}`, {
    method: 'PATCH',
    json: payload
  });
}

export async function fetchAiAuditLogs({ page = 0, size = 25, referenceId = '', signal } = {}) {
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (referenceId) params.set('referenceId', referenceId);
  return request(`/api/v1/admin/ai/audit-logs?${params.toString()}`, { method: 'GET', signal });
}

export async function fetchDatasetStatus({ signal } = {}) {
  return request('/api/v1/admin/datasets/status', { method: 'GET', signal });
}

export async function fetchDatasetDepartments({ signal } = {}) {
  return request('/api/v1/admin/datasets/departments', { method: 'GET', signal });
}

export async function triggerDatasetImport() {
  return request('/api/v1/admin/datasets/import', { method: 'POST' });
}

// --- Versioned Policy Snapshots (Batch 1 Step 2 — ROLE_ADMIN + CSRF) ---

export async function fetchPolicyVersions({ signal } = {}) {
  return request('/api/v1/admin/policies/versions', { method: 'GET', signal });
}

export async function activatePolicySnapshot({
  versionLabel,
  sourceLabel = '',
  allowCorrection = false,
  correctionReason = '',
  departmentsFile,
  fieldsFile,
  categoriesFile,
  localRulesFile,
}) {
  const body = new FormData();
  body.append('versionLabel', versionLabel);
  if (sourceLabel && sourceLabel.trim()) {
    body.append('sourceLabel', sourceLabel.trim());
  }
  if (allowCorrection) {
    body.append('allowCorrection', 'true');
  }
  if (correctionReason && correctionReason.trim()) {
    body.append('correctionReason', correctionReason.trim());
  }
  body.append('departments', departmentsFile);
  body.append('fields', fieldsFile);
  body.append('categories', categoriesFile);
  body.append('localRules', localRulesFile);
  return request('/api/v1/admin/policies/snapshots/activate', {
    method: 'POST',
    body,
  });
}

// --- Policy Engine, RAG Case Memory & Observability ---

export async function fetchOfficerPolicyEvaluation(referenceId, { signal } = {}) {
  return request(`/api/v1/officer/complaints/${encodeURIComponent(referenceId)}/policy-evaluation`, {
    method: 'GET',
    signal,
  });
}

export async function fetchOfficerRagRecommendations(referenceId, { topK = 5, signal } = {}) {
  return request(
    `/api/v1/officer/complaints/${encodeURIComponent(referenceId)}/rag-recommendations?topK=${encodeURIComponent(String(topK))}`,
    { method: 'GET', signal }
  );
}

export async function searchHistoricalRagCases(payload, { signal } = {}) {
  return request('/api/v1/officer/rag/search', {
    method: 'POST',
    json: payload,
    signal,
  });
}

export async function fetchObservabilityStatus({ signal } = {}) {
  return request('/api/v1/admin/ai/observability/status', { method: 'GET', signal });
}

// --- HackFusion 4.0 Extension APIs ---

export async function createPolicyDraft({ versionLabel, rulesJson = '{}', migrationRulesJson = '{}', reason = '' }) {
  return request('/api/v1/admin/policies/draft', {
    method: 'POST',
    json: { versionLabel, rulesJson, migrationRulesJson, reason }
  });
}

export async function transitionPolicySnapshot(id, targetStatus) {
  return request(`/api/v1/admin/policies/${encodeURIComponent(id)}/transition`, {
    method: 'POST',
    json: { targetStatus }
  });
}

export async function fetchOfficerHotspots({ minReports = 2, windowDays = 180, signal } = {}) {
  return request(`/api/v1/officer/hotspots?minReports=${minReports}&windowDays=${windowDays}`, {
    method: 'GET',
    signal
  });
}

export async function fetchSlaEscalations({ signal } = {}) {
  return request('/api/v1/officer/sla/escalations', { method: 'GET', signal });
}

export async function acknowledgeSlaEscalation(grievanceId, level = 2) {
  return request(`/api/v1/officer/sla/escalations/${encodeURIComponent(grievanceId)}/acknowledge?level=${level}`, {
    method: 'POST'
  });
}

export async function createWorkOrder({ grievanceId, departmentId, severity = 'MODERATE' }) {
  return request('/api/v1/officer/work-orders', {
    method: 'POST',
    json: { grievanceId, departmentId, severity }
  });
}

export async function addWorkOrderDependency({ workOrderId, dependsOnWorkOrderId }) {
  return request('/api/v1/officer/work-orders/dependencies', {
    method: 'POST',
    json: { workOrderId, dependsOnWorkOrderId }
  });
}

export async function requestWorkOrderTransfer(workOrderId, { toDepartmentId, reason }) {
  return request(`/api/v1/officer/work-orders/${encodeURIComponent(workOrderId)}/transfer`, {
    method: 'POST',
    json: { toDepartmentId, reason }
  });
}
