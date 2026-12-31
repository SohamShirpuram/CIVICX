import { clearCsrfToken, request } from '../../../api/request.js';
import {
  assignOfficerComplaint,
  completeCaptureSession,
  createAdminUser,
  createCaptureSession,
  createIncidentGroup,
  fetchAdminUsers,
  fetchAssignableOfficers,
  fetchComplaintRelationships,
  fetchIncidents,
  fetchOfficerAttachmentBlob,
  fetchOfficerAnalyticsSummary,
  fetchOfficerComplaintDetail,
  fetchOfficerComplaints,
  fetchDocumentVerificationSummary,
  fetchGuruAiAdminSummary,
  fetchOfficerGuruAiAdvisory,
  fetchOfficerHotspots,
  fetchOfficerRecurrence,
  fetchOfficerRecurrenceDetail,
  fetchOfficerRecurrenceComplaints,
  reviewOfficerRecurrenceHypothesis,
  fetchAdminHotspots,
  fetchAdminHotspotDetail,
  fetchAdminRecurrence,
  fetchAdminRecurrenceDetail,
  fetchAdminRecurrenceComplaints,
  reviewAdminRecurrenceHypothesis,
  fetchOfficerComplaintSla,
  fetchOfficerComplaintEscalations,
  submitManualComplaintEscalation,
  fetchOfficerSlaAnalytics,
  fetchAdminSlaAnalytics,
  fetchAdminEscalationHistory,
  fetchAdminReopenedComplaints,
  fetchDepartmentsDirectory,
  fetchAdminDepartments,
  createAdminDepartment,
  updateAdminDepartment,
  updateAdminDepartmentStatus,
  fetchAdminDashboard,
  fetchAdminDepartmentPerformance,
  fetchAdminComplaintStatistics,
  fetchAdminOfficerPerformance,
  fetchCollectorDashboard,
  fetchCollectorDepartmentOverview,
  fetchCollectorEscalations,
  fetchCollectorReports,
  submitCollectorEscalation,
  fetchOfficerNotifications,
  fetchOfficerPolicyEvaluation,
  fetchOfficerRagRecommendations,
  fetchOfficerResolutionEvidenceBlob,
  fetchOfficerWorkOrders,
  fetchWorkOrderDependencies,
  fetchSlaAlerts,
  fetchSlaEscalations,
  fetchStaffDocumentVerifications,
  fetchWardAnalytics,
  reissueAdminActivation,
  recordOfficerGuruAiOverride,
  resolveIncidentGroup,
  resolveOfficerComplaintWithEvidence,
  reviewStaffDocumentVerification,
  searchHistoricalRagCases,
  submitHumanReviewDecision,
  updateAdminUser,
  updateOfficerComplaintStatus,
  uploadCaptureClip,
  uploadOfficerFieldEvidence,
} from '../../../api/staffApi.js';

export const STATUS_DISPLAY_MAP = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  ASSIGNED: 'Assigned',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
};

export const PRIORITY_DISPLAY_MAP = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
};

export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_EVIDENCE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

function computeSlaHoursRemaining(slaDueAt) {
  if (!slaDueAt) return null;
  const dueMs = new Date(slaDueAt).getTime();
  if (Number.isNaN(dueMs)) return null;
  return Math.round((dueMs - Date.now()) / (1000 * 60 * 60));
}

function formatDate(iso) {
  if (!iso) return '—';
  return String(iso).slice(0, 10);
}

function formatDateTime(iso) {
  if (!iso) return '—';
  return String(iso).slice(0, 16).replace('T', ' ');
}

function displayStatus(rawStatus, requiresHumanReview, humanReviewStatus) {
  if (requiresHumanReview && humanReviewStatus === 'PENDING' && rawStatus === 'SUBMITTED') {
    return 'Pending Approval';
  }
  return STATUS_DISPLAY_MAP[rawStatus] || rawStatus || 'Submitted';
}

export function normalizeOfficerActor(session) {
  if (!session?.authenticated || !session?.actor) return null;
  const role = session.role || '';
  if (!['ROLE_OFFICER', 'ROLE_SUPERVISOR', 'ROLE_ADMIN', 'ROLE_COLLECTOR'].includes(role)) return null;
  const actor = session.actor;
  const wards = Array.isArray(actor.wardScope) ? actor.wardScope : [];
  return {
    staffId: actor.id,
    employeeId: actor.id ? String(actor.id).slice(0, 8).toUpperCase() : 'STAFF',
    name: actor.fullName || 'Municipal Officer',
    designation: role.replace('ROLE_', ''),
    role,
    department: actor.departmentCode || (role === 'ROLE_ADMIN' ? 'All Departments' : 'Unassigned'),
    departmentCode: actor.departmentCode || null,
    departments: actor.departmentCode ? [actor.departmentCode] : [],
    wardScope: wards,
    jurisdiction: role === 'ROLE_ADMIN' || role === 'ROLE_COLLECTOR'
      ? 'All Departments & All Wards'
      : wards.length > 0
        ? `Wards ${wards.join(', ')}`
        : 'Department-wide',
    email: actor.email || '—',
    phone: '—',
    officeLocation: 'Nanded-Waghala City Municipal Corporation',
    lastLogin: 'Active session',
  };
}

export function normalizeComplaintSummary(item, officerNameById = new Map()) {
  const rawStatus = item.status || 'SUBMITTED';
  const severity = item.severity || 'MEDIUM';
  const assignedId = item.assignedOfficerId || null;
  return {
    id: item.referenceId,
    referenceId: item.referenceId,
    citizenName: item.redacted ? 'Redacted (Sensitive)' : 'Verified Citizen',
    citizenPhone: 'Hidden (Privacy Policy)',
    citizenWard: item.wardNumber != null ? `Ward ${item.wardNumber}` : 'Ward N/A',
    wardNumber: item.wardNumber ?? null,
    preferredLanguage: item.language || 'en',
    title: item.subCategoryCode || item.departmentCode || item.referenceId,
    description: item.redacted ? 'Details redacted pending Supervisor/Admin review.' : (item.description || ''),
    category: item.subCategoryCode || '—',
    department: item.departmentCode || '—',
    departmentCode: item.departmentCode || '',
    location: item.redacted
      ? 'Redacted (Sensitive)'
      : (item.locationText || (item.wardNumber != null ? `Ward ${item.wardNumber}` : '—')),
    coordinates: null, // Backend does not store verified GPS lat/lng coordinates yet
    submittedDate: formatDate(item.submittedAt),
    submittedAt: item.submittedAt,
    priority: PRIORITY_DISPLAY_MAP[severity] || 'Medium',
    rawSeverity: severity,
    status: displayStatus(rawStatus, Boolean(item.requiresHumanReview), item.humanReviewStatus),
    rawStatus,
    requiresHumanReview: Boolean(item.requiresHumanReview),
    humanReviewStatus: item.humanReviewStatus || 'NOT_REQUIRED',
    sensitivityLevel: item.sensitivityLevel || 'NORMAL',
    redacted: Boolean(item.redacted),
    identityHidden: Boolean(item.identityHidden ?? item.redacted),
    slaDueAt: item.slaDueAt || null,
    slaHoursRemaining: computeSlaHoursRemaining(item.slaDueAt),
    assignedOfficerId: assignedId,
    assignedAt: item.assignedAt || null,
    assignedTo: assignedId ? (officerNameById.get(assignedId) || `Officer ${String(assignedId).slice(0, 8)}`) : 'Unassigned',
    incidentGroupId: item.incidentGroupId || null,
    version: item.version ?? 0,
    images: [],
    resolutionEvidence: [],
    notes: [],
    history: [],
    reopened: Boolean(item.reopened),
    latestReopenAt: item.latestReopenAt || null,
    requiresFreshResolutionEvidence: Boolean(item.requiresFreshResolutionEvidence),
    humanAttentionRequired: Boolean(item.humanAttentionRequired),
    humanAttentionReason: item.humanAttentionReason || null,
    citizenReminderCount: item.citizenReminderCount ?? 0,
    resolutionRemarks: item.resolutionRemarks || null,
    resolvedAt: item.resolvedAt || null,
    resolutionResponseStatus: item.resolutionResponseStatus || null,
    resolutionResponseDueAt: item.resolutionResponseDueAt || null,
    autoClosed: Boolean(item.autoClosed),
    workOrder: null,
    aiAnalysis: null,
  };
}

export function normalizeComplaintDetail(detail, officerNameById = new Map()) {
  const base = normalizeComplaintSummary(detail, officerNameById);
  const safety = detail.safetyReview || {};
  const history = Array.isArray(detail.timeline)
    ? detail.timeline.map((h, idx) => ({
        id: `t-${idx}`,
        action: `${h.previousStatus ? `${h.previousStatus} → ` : ''}${h.status}${h.remarks ? ` — ${h.remarks}` : ''}`,
        actor: h.actorRole || 'SYSTEM',
        timestamp: formatDateTime(h.changedAt),
      }))
    : [];
  const auditEvents = Array.isArray(detail.auditEvents)
    ? detail.auditEvents.map((a) => ({
        id: a.eventId,
        action: `Human Review: ${a.reviewOutcome}${a.remarks ? ` — ${a.remarks}` : ''}`,
        actor: a.reviewerRole || 'SUPERVISOR',
        timestamp: formatDateTime(a.reviewedAt),
      }))
    : [];

  return {
    ...base,
    description: detail.redacted
      ? 'Sensitive details redacted pending Supervisor/Admin review.'
      : (detail.description || 'No description provided.'),
    rejectionReason: detail.rejectionReason || null,
    images: Array.isArray(detail.attachments)
      ? detail.attachments.map((att) => ({
          id: att.attachmentId,
          attachmentId: att.attachmentId,
          fileName: att.fileName,
          mimeType: att.mimeType,
          sizeBytes: att.sizeBytes,
          url: att.url,
        }))
      : [],
    resolutionEvidence: Array.isArray(detail.resolutionEvidence)
      ? detail.resolutionEvidence.map((ev) => ({
          id: ev.evidenceId,
          evidenceId: ev.evidenceId,
          fileName: ev.fileName,
          mimeType: ev.mimeType,
          sizeBytes: ev.sizeBytes,
          evidenceStage: ev.evidenceStage || 'GENERAL',
          contentSha256: ev.contentSha256 || null,
          uploadedAt: formatDateTime(ev.uploadedAt),
          rawUploadedAt: ev.uploadedAt,
          url: ev.url,
        }))
      : [],
    history: [...history, ...auditEvents],
    workOrder: detail.workOrder || null,
    safetyReview: safety,
    policyDecision: detail.policyDecision || null,
    identityHidden: Boolean(detail.identityHidden ?? detail.policyDecision?.identityHiding ?? detail.redacted),
    aiAnalysis: detail.policyDecision || safety.requiresHumanReview || (Array.isArray(safety.safetyFlags) && safety.safetyFlags.length > 0)
      ? {
          suggestedCategory: detail.policyDecision?.subcategory || detail.subCategoryCode || '—',
          suggestedDepartment: detail.policyDecision?.responsibleDepartmentName || detail.departmentCode || '—',
          severity: PRIORITY_DISPLAY_MAP[detail.severity] || 'Medium',
          confidence: typeof (detail.policyDecision?.confidence ?? safety.classificationConfidence) === 'number'
            ? Math.round((detail.policyDecision?.confidence ?? safety.classificationConfidence) * 100)
            : 0,
          missingInformation: Array.isArray(detail.policyDecision?.humanReviewReasons) && detail.policyDecision.humanReviewReasons.length > 0
            ? detail.policyDecision.humanReviewReasons
            : (Array.isArray(safety.reasons) ? safety.reasons : []),
          safetyFlags: Array.isArray(detail.policyDecision?.safetyFlags)
            ? detail.policyDecision.safetyFlags
            : (Array.isArray(safety.safetyFlags) ? safety.safetyFlags : []),
        }
      : null,
  };
}

function buildFallbackAnalytics(complaints, wardStats, slaAlerts, officerNameById = new Map()) {
  const total = complaints.length;
  const resolved = complaints.filter((c) => c.rawStatus === 'RESOLVED').length;
  const rejected = complaints.filter((c) => c.rawStatus === 'REJECTED').length;
  const active = total - resolved - rejected;
  const resolutionRate = total > 0 ? Math.round((resolved / total) * 100) : 0;

  const breachedOrAtRisk = Array.isArray(slaAlerts?.items) ? slaAlerts.items.length : 0;
  const slaCompliance = active > 0
    ? Math.max(0, Math.round(((active - Math.min(breachedOrAtRisk, active)) / active) * 100))
    : (total > 0 ? 100 : 0);

  const colors = ['#14325C', '#1D5B9E', '#E8740C', '#1B7A43', '#C0392B', '#64748B'];
  const catCounts = new Map();
  const deptCounts = new Map();
  const officerResolved = new Map();
  for (const c of complaints) {
    catCounts.set(c.category, (catCounts.get(c.category) || 0) + 1);
    const entry = deptCounts.get(c.department) || { total: 0, active: 0, resolved: 0, atRisk: 0 };
    entry.total += 1;
    if (c.rawStatus === 'RESOLVED') {
      entry.resolved += 1;
      if (c.assignedOfficerId) {
        officerResolved.set(c.assignedOfficerId, (officerResolved.get(c.assignedOfficerId) || 0) + 1);
      }
    } else if (c.rawStatus !== 'REJECTED') {
      entry.active += 1;
      if (c.slaHoursRemaining != null && c.slaHoursRemaining <= 24) entry.atRisk += 1;
    }
    deptCounts.set(c.department, entry);
  }

  const byCategory = Array.from(catCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([label, count], idx) => ({ label, count, color: colors[idx % colors.length] }));

  const dailyBuckets = new Map();
  for (let i = 6; i >= 0; i -= 1) {
    const key = new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
    dailyBuckets.set(key, { day: key.slice(5), intake: 0, resolved: 0 });
  }
  for (const c of complaints) {
    if (c.submittedDate && dailyBuckets.has(c.submittedDate)) {
      dailyBuckets.get(c.submittedDate).intake += 1;
    }
    if (c.resolvedAt) {
      const rKey = String(c.resolvedAt).slice(0, 10);
      if (dailyBuckets.has(rKey)) dailyBuckets.get(rKey).resolved += 1;
    }
  }

  const departmentWorkload = Array.from(deptCounts.entries()).map(([department, counts]) => {
    const deptSla = counts.active > 0
      ? Math.max(0, Math.round(((counts.active - Math.min(counts.atRisk, counts.active)) / counts.active) * 100))
      : (counts.total > 0 ? 100 : 0);
    const resShare = counts.total > 0 ? Math.round((counts.resolved / counts.total) * 100) : 0;
    return {
      department,
      total: counts.total,
      active: counts.active,
      resolved: counts.resolved,
      slaCompliance: deptSla,
      slaMet: `${deptSla}% SLA · ${resShare}% resolved`,
    };
  });

  const departmentRanking = Array.from(deptCounts.entries())
    .map(([department, counts]) => {
      const score = counts.active > 0
        ? Math.max(0, Math.round(((counts.active - Math.min(counts.atRisk, counts.active)) / counts.active) * 100))
        : (counts.total > 0 ? 100 : 0);
      return {
        department,
        score,
        active: counts.active,
        resolved: counts.resolved,
        trend: counts.atRisk > 0 ? `${counts.atRisk} at risk` : 'On track',
      };
    })
    .sort((a, b) => b.score - a.score || b.resolved - a.resolved)
    .map((item, idx) => ({ ...item, rank: idx + 1 }));

  const officerProductivity = Array.from(officerResolved.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([staffId, count]) => ({
      staffId,
      officer: officerNameById.get(staffId) || `Officer ${String(staffId).slice(0, 8)}`,
      resolved: count,
    }));

  const wards = Array.isArray(wardStats?.wards) ? wardStats.wards : [];
  const maxWard = Math.max(0, ...wards.map((w) => w.total || 0));
  const wardHeatmap = wards.map((w) => {
    const cnt = w.total || 0;
    let level = 'low';
    if (cnt === 0) level = 'low';
    else if (maxWard >= 4 && cnt >= maxWard * 0.75) level = 'critical';
    else if ((w.slaAtRisk || 0) > 0 || (maxWard >= 2 && cnt >= maxWard * 0.5)) level = 'high';
    else if (cnt >= 2) level = 'medium';
    return {
      wardNumber: w.wardNumber,
      area: `Ward ${w.wardNumber}`,
      count: cnt,
      slaAtRisk: w.slaAtRisk || 0,
      level,
    };
  });

  return {
    total,
    active,
    resolved,
    rejected,
    pendingApprovals: complaints.filter((c) => c.requiresHumanReview && c.humanReviewStatus === 'PENDING').length,
    humanAttentionCount: complaints.filter((c) => c.humanAttentionRequired).length,
    resolutionRate,
    avgResolutionHours: null,
    slaCompliance,
    slaAtRiskCount: breachedOrAtRisk,
    citizenSatisfaction: null,
    feedbackCount: 0,
    byCategory,
    dailyTrend: Array.from(dailyBuckets.values()),
    monthlyTrend: [],
    departmentWorkload,
    officerProductivity,
    departmentRanking,
    wardHeatmap,
    wards,
    source: 'DERIVED_FROM_QUEUE',
  };
}

export const officerApi = {
  async getSession() {
    return request('/api/v1/auth/session', { method: 'GET' });
  },

  async login({ email, password, portalMode = null, selectedDepartmentCode = null }) {
    if (!email?.trim() || !password) {
      throw new Error('Official email and password are required.');
    }
    const payload = { email: email.trim(), password };
    if (portalMode) {
      payload.portalMode = String(portalMode).toUpperCase();
    }
    if (selectedDepartmentCode) {
      payload.selectedDepartmentCode = String(selectedDepartmentCode).toUpperCase();
    }
    const res = await request('/api/v1/staff/auth/login', {
      method: 'POST',
      json: payload,
    });
    clearCsrfToken();
    return normalizeOfficerActor(res);
  },

  async logout() {
    try {
      await request('/api/v1/auth/logout', { method: 'POST' });
    } finally {
      clearCsrfToken();
    }
  },

  async fetchDashboardBundle() {
    const [queueRes, workOrdersRes, notifsRes, wardRes, summaryRes, slaRes, staffRes, deptRes, incidentsRes] = await Promise.all([
      fetchOfficerComplaints({ page: 0, size: 100 }),
      fetchOfficerWorkOrders().catch(() => ({ items: [] })),
      fetchOfficerNotifications().catch(() => ({ items: [], readStatePersisted: false })),
      fetchWardAnalytics().catch(() => ({ wards: [] })),
      fetchOfficerAnalyticsSummary().catch(() => null),
      fetchSlaAlerts().catch(() => ({ items: [] })),
      fetchAssignableOfficers().catch(() => ({ items: [] })),
      request('/api/v1/reference/departments', { method: 'GET' }).catch(() => ({ departments: [] })),
      fetchIncidents({ page: 0, size: 50 }).catch(() => ({ items: [] })),
    ]);

    const assignableOfficers = Array.isArray(staffRes?.items) ? staffRes.items : [];
    const officerNameById = new Map(assignableOfficers.map((s) => [s.staffId, s.fullName]));

    const rawItems = Array.isArray(queueRes?.items) ? queueRes.items : [];
    const complaints = rawItems.map((item) => normalizeComplaintSummary(item, officerNameById));

    const workOrders = (Array.isArray(workOrdersRes?.items) ? workOrdersRes.items : []).map((wo) => ({
      id: wo.workOrderNumber,
      complaintId: wo.referenceId,
      title: `${wo.departmentCode} — ${wo.subCategoryCode || 'Grievance'}`,
      dispatchMode: wo.dispatchMode || 'SYNTHETIC_LOCAL_ONLY',
      assignedOfficer: wo.defaultAssignee || 'Not set',
      slaLabel: wo.slaDays != null ? `${wo.slaDays} day(s)` : '—',
      dueDate: formatDate(wo.slaDueAt),
      status: STATUS_DISPLAY_MAP[wo.status] || wo.status || 'Submitted',
    }));

    const notifications = (Array.isArray(notifsRes?.items) ? notifsRes.items : []).map((n) => ({
      id: n.id,
      complaintId: n.referenceId,
      type: n.type,
      title: n.title,
      message: n.message,
      timestamp: formatDateTime(n.timestamp),
      unread: !n.read,
    }));

    const departments = (Array.isArray(deptRes?.departments) ? deptRes.departments : []).map((d) => ({
      code: d.departmentCode,
      label: d.displayName?.en || d.departmentCode,
    }));

    return {
      complaints,
      notifications,
      notificationsReadPersisted: Boolean(notifsRes?.readStatePersisted),
      workOrders,
      incidents: Array.isArray(incidentsRes?.items) ? incidentsRes.items : [],
      assignableOfficers,
      departments,
      analytics: summaryRes && summaryRes.source === 'LIVE_POSTGRESQL'
        ? { ...summaryRes, wards: Array.isArray(wardRes?.wards) ? wardRes.wards : [] }
        : buildFallbackAnalytics(complaints, wardRes, slaRes, officerNameById),
      slaAlerts: Array.isArray(slaRes?.items) ? slaRes.items : [],
    };
  },

  async fetchIncidents(options) {
    return fetchIncidents(options);
  },

  async createIncidentGroup(payload) {
    return createIncidentGroup(payload);
  },

  async resolveIncidentGroup(groupId, payload) {
    return resolveIncidentGroup(groupId, payload);
  },

  async fetchComplaintDetail(referenceId, assignableOfficers = []) {
    const detail = await fetchOfficerComplaintDetail(referenceId);
    const nameMap = new Map(assignableOfficers.map((s) => [s.staffId, s.fullName]));
    return normalizeComplaintDetail(detail, nameMap);
  },

  async assignComplaint(referenceId, payload) {
    return assignOfficerComplaint(referenceId, payload);
  },

  async submitHumanReview(referenceId, payload) {
    return submitHumanReviewDecision(referenceId, payload);
  },

  async updateStatus(referenceId, payload) {
    return updateOfficerComplaintStatus(referenceId, payload);
  },

  async resolveWithEvidence(referenceId, payload) {
    return resolveOfficerComplaintWithEvidence(referenceId, payload);
  },

  async uploadFieldEvidence(referenceId, payload) {
    return uploadOfficerFieldEvidence(referenceId, payload);
  },

  async fetchAttachmentBlob(referenceId, attachmentId, options) {
    return fetchOfficerAttachmentBlob(referenceId, attachmentId, options);
  },

  async fetchResolutionEvidenceBlob(referenceId, evidenceId, options) {
    return fetchOfficerResolutionEvidenceBlob(referenceId, evidenceId, options);
  },

  async fetchPolicyEvaluation(referenceId, options) {
    return fetchOfficerPolicyEvaluation(referenceId, options);
  },

  async fetchRagRecommendations(referenceId, options) {
    return fetchOfficerRagRecommendations(referenceId, options);
  },

  async searchHistoricalCases(payload, options) {
    return searchHistoricalRagCases(payload, options);
  },

  async fetchHotspots(params, options) {
    return fetchOfficerHotspots(params, options);
  },

  async fetchRecurrence(params, options) {
    return fetchOfficerRecurrence(params, options);
  },

  async fetchRecurrenceDetail(patternId, params, options) {
    return fetchOfficerRecurrenceDetail(patternId, params, options);
  },

  async fetchRecurrenceComplaints(patternId, params, options) {
    return fetchOfficerRecurrenceComplaints(patternId, params, options);
  },

  async reviewRecurrenceHypothesis(patternId, payload) {
    return reviewOfficerRecurrenceHypothesis(patternId, payload);
  },

  async fetchAdminHotspots(params, options) {
    return fetchAdminHotspots(params, options);
  },

  async fetchAdminHotspotDetail(hotspotId, params, options) {
    return fetchAdminHotspotDetail(hotspotId, params, options);
  },

  async fetchAdminRecurrence(params, options) {
    return fetchAdminRecurrence(params, options);
  },

  async fetchAdminRecurrenceDetail(patternId, params, options) {
    return fetchAdminRecurrenceDetail(patternId, params, options);
  },

  async fetchAdminRecurrenceComplaints(patternId, params, options) {
    return fetchAdminRecurrenceComplaints(patternId, params, options);
  },

  async reviewAdminRecurrenceHypothesis(patternId, payload) {
    return reviewAdminRecurrenceHypothesis(patternId, payload);
  },

  async fetchComplaintSla(referenceId, options) {
    return fetchOfficerComplaintSla(referenceId, options);
  },

  async fetchComplaintEscalations(referenceId, options) {
    return fetchOfficerComplaintEscalations(referenceId, options);
  },

  async submitManualEscalation(referenceId, payload) {
    return submitManualComplaintEscalation(referenceId, payload);
  },

  async fetchOfficerSlaAnalytics(params, options) {
    return fetchOfficerSlaAnalytics(params, options);
  },

  async fetchAdminSlaAnalytics(params, options) {
    return fetchAdminSlaAnalytics(params, options);
  },

  async fetchAdminEscalationHistory(params, options) {
    return fetchAdminEscalationHistory(params, options);
  },

  async fetchAdminReopenedComplaints(params, options) {
    return fetchAdminReopenedComplaints(params, options);
  },

  async fetchDepartmentsDirectory(options) {
    return fetchDepartmentsDirectory(options);
  },

  async fetchAdminDepartments(options) {
    return fetchAdminDepartments(options);
  },

  async createAdminDepartment(payload) {
    return createAdminDepartment(payload);
  },

  async updateAdminDepartment(departmentId, payload) {
    return updateAdminDepartment(departmentId, payload);
  },

  async updateAdminDepartmentStatus(departmentId, payload) {
    return updateAdminDepartmentStatus(departmentId, payload);
  },

  async fetchAdminDashboard(params, options) {
    return fetchAdminDashboard(params, options);
  },

  async fetchAdminDepartmentPerformance(params, options) {
    return fetchAdminDepartmentPerformance(params, options);
  },

  async fetchAdminComplaintStatistics(params, options) {
    return fetchAdminComplaintStatistics(params, options);
  },

  async fetchAdminOfficerPerformance(options) {
    return fetchAdminOfficerPerformance(options);
  },

  async fetchCollectorDashboard(params, options) {
    return fetchCollectorDashboard(params, options);
  },

  async fetchCollectorDepartmentOverview(params, options) {
    return fetchCollectorDepartmentOverview(params, options);
  },

  async fetchCollectorEscalations(options) {
    return fetchCollectorEscalations(options);
  },

  async fetchCollectorReports(params, options) {
    return fetchCollectorReports(params, options);
  },

  async submitCollectorEscalation(referenceId, payload) {
    return submitCollectorEscalation(referenceId, payload);
  },

  async fetchSlaEscalations(params, options) {
    return fetchSlaEscalations(params, options);
  },

  async fetchAdminUsers(params, options) {
    return fetchAdminUsers({ ...(params || {}), ...(options || {}) });
  },

  async createAdminUser(payload) {
    return createAdminUser(payload);
  },

  async updateAdminUser(staffId, payload) {
    return updateAdminUser(staffId, payload);
  },

  async reissueAdminActivation(staffId, payload) {
    return reissueAdminActivation(staffId, payload);
  },

  async fetchDocumentVerificationSummary(options) {
    return fetchDocumentVerificationSummary(options);
  },

  async fetchStaffDocumentVerifications(options) {
    return fetchStaffDocumentVerifications(options);
  },

  async reviewStaffDocumentVerification(verificationId, payload) {
    return reviewStaffDocumentVerification(verificationId, payload);
  },

  async fetchGuruAiAdvisory(referenceId, options) {
    return fetchOfficerGuruAiAdvisory(referenceId, options);
  },

  async recordGuruAiOverride(referenceId, payload) {
    return recordOfficerGuruAiOverride(referenceId, payload);
  },

  async fetchGuruAiSummary(options) {
    return fetchGuruAiAdminSummary(options);
  },

  async fetchComplaintRelationships(referenceId, options) {
    return fetchComplaintRelationships(referenceId, options);
  },

  async fetchWorkOrderDependencies(referenceId, options) {
    return fetchWorkOrderDependencies(referenceId, options);
  },

  async createCaptureSession(referenceId) {
    return createCaptureSession(referenceId);
  },

  async uploadCaptureClip(referenceId, sessionId, payload) {
    return uploadCaptureClip(referenceId, sessionId, payload);
  },

  async completeCaptureSession(referenceId, sessionId, payload) {
    return completeCaptureSession(referenceId, sessionId, payload);
  },
};
