// Extension 06 — Pure helpers for privacy-safe Geographic Hotspots MVP.
// Zero fabricated coordinates, zero fabricated polygons, zero PII exposure.

export const HOTSPOT_DATE_WINDOWS = [
  { value: '7', label: 'Last 7 Days' },
  { value: '30', label: 'Last 30 Days' },
  { value: '90', label: 'Last 90 Days' },
  { value: '365', label: 'Last 365 Days' },
];

export const HOTSPOT_STATUS_OPTIONS = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'ASSIGNED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
];

export const HOTSPOT_SEVERITY_OPTIONS = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

export function computeWindowDates(days = 30, now = new Date()) {
  const n = Math.max(1, Math.min(366, Number(days) || 30));
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const start = new Date(end.getTime() - (n - 1) * 24 * 60 * 60 * 1000);
  return {
    from: start.toISOString().slice(0, 10),
    to: end.toISOString().slice(0, 10),
  };
}

export function buildHotspotQueryParams(filters = {}, now = new Date()) {
  const params = new URLSearchParams();
  const windowDays = filters.windowDays ? Number(filters.windowDays) : null;
  if (filters.from || filters.to) {
    if (filters.from) params.set('from', String(filters.from).trim());
    if (filters.to) params.set('to', String(filters.to).trim());
  } else if (windowDays && Number.isFinite(windowDays)) {
    const { from, to } = computeWindowDates(windowDays, now);
    params.set('from', from);
    params.set('to', to);
  }

  const pushIfSet = (key, value) => {
    if (value === undefined || value === null) return;
    const str = String(value).trim();
    if (!str || str === 'All' || str === 'ALL') return;
    params.set(key, str);
  };

  pushIfSet('departmentCode', filters.departmentCode);
  pushIfSet('categoryCode', filters.categoryCode);
  pushIfSet('subCategoryCode', filters.subCategoryCode);
  pushIfSet('status', filters.status);
  pushIfSet('severity', filters.severity);
  pushIfSet('wardNumber', filters.wardNumber);
  pushIfSet('taluka', filters.taluka);
  return params;
}

export function hasVerifiedCoordinates(item) {
  return Boolean(
    item &&
      item.coordinates &&
      typeof item.coordinates.lat === 'number' &&
      Number.isFinite(item.coordinates.lat) &&
      typeof item.coordinates.lng === 'number' &&
      Number.isFinite(item.coordinates.lng)
  );
}

export function normalizeHotspotsResponse(data) {
  if (!data || typeof data !== 'object') {
    return {
      source: 'LIVE_POSTGRESQL_AGGREGATE',
      window: { from: '', to: '', days: 30 },
      privacy: {
        kThreshold: 3,
        sensitiveExcluded: true,
        misconductExcluded: true,
        suppressedBucketCount: 0,
        coordinatesAvailable: false,
        geoJsonAvailable: false,
        boundarySource: null,
      },
      totals: {
        publishedComplaints: 0,
        openComplaints: 0,
        slaAtRiskComplaints: 0,
        resolvedComplaints: 0,
      },
      wardTalukaMatrix: [],
      rankedHotspots: [],
      byDepartment: [],
      byCategory: [],
      byStatus: [],
      bySeverity: [],
    };
  }
  return {
    source: data.source || 'LIVE_POSTGRESQL_AGGREGATE',
    window: data.window || { from: '', to: '', days: 30 },
    privacy: {
      kThreshold: Number(data.privacy?.kThreshold ?? 3),
      sensitiveExcluded: data.privacy?.sensitiveExcluded !== false,
      misconductExcluded: data.privacy?.misconductExcluded !== false,
      suppressedBucketCount: Number(data.privacy?.suppressedBucketCount ?? 0),
      coordinatesAvailable: Boolean(data.privacy?.coordinatesAvailable),
      geoJsonAvailable: Boolean(data.privacy?.geoJsonAvailable),
      boundarySource: data.privacy?.boundarySource || null,
    },
    totals: {
      publishedComplaints: Number(data.totals?.publishedComplaints ?? 0),
      openComplaints: Number(data.totals?.openComplaints ?? 0),
      slaAtRiskComplaints: Number(data.totals?.slaAtRiskComplaints ?? 0),
      resolvedComplaints: Number(data.totals?.resolvedComplaints ?? 0),
    },
    wardTalukaMatrix: Array.isArray(data.wardTalukaMatrix) ? data.wardTalukaMatrix : [],
    rankedHotspots: Array.isArray(data.rankedHotspots) ? data.rankedHotspots : [],
    byDepartment: Array.isArray(data.byDepartment) ? data.byDepartment : [],
    byCategory: Array.isArray(data.byCategory) ? data.byCategory : [],
    byStatus: Array.isArray(data.byStatus) ? data.byStatus : [],
    bySeverity: Array.isArray(data.bySeverity) ? data.bySeverity : [],
  };
}

export function formatHotspotRiskLabel(level) {
  switch (String(level || '').toLowerCase()) {
    case 'critical':
      return 'Critical Hotspot';
    case 'high':
      return 'High Activity';
    case 'medium':
      return 'Moderate';
    default:
      return 'Low';
  }
}

export function buildQueueDrillDownTarget(row) {
  if (!row) return { statusFilter: 'All', search: '' };
  if (row.wardNumber != null) {
    return { statusFilter: row.slaAtRisk > 0 ? 'All' : 'All', search: `Ward ${row.wardNumber}` };
  }
  return { statusFilter: 'All', search: row.departmentCode || '' };
}

// --- Extension 06: Recurrence Patterns, Incident Clustering & Root-Cause Helpers ---

export const RECURRENCE_CLASSIFICATION_OPTIONS = [
  'SAME_INCIDENT_CANDIDATE',
  'RECURRING_INCIDENT_PATTERN',
  'RELATED_INCIDENTS',
  'INSUFFICIENT_EVIDENCE',
];

export const HOTSPOT_LIFECYCLE_OPTIONS = [
  'EMERGING',
  'PERSISTENT',
  'RECURRING_INFRASTRUCTURE',
  'HIGH_FREQUENCY',
  'MONITORING',
];

export const ROOT_CAUSE_REVIEW_ACTIONS = [
  { value: 'VERIFIED_BY_OFFICIAL', label: 'Verified by Official' },
  { value: 'NEEDS_FIELD_INSPECTION', label: 'Needs Field Inspection' },
  { value: 'REJECTED_BY_OFFICIAL', label: 'Hypothesis Rejected' },
];

export function formatClassificationLabel(classification) {
  switch (String(classification || '').toUpperCase()) {
    case 'SAME_INCIDENT_CANDIDATE':
      return 'Same Incident Candidate';
    case 'RECURRING_INCIDENT_PATTERN':
      return 'Recurring Incident Pattern';
    case 'RELATED_INCIDENTS':
      return 'Related Incidents';
    case 'UNRELATED_INCIDENTS':
      return 'Unrelated Incidents';
    default:
      return 'Insufficient Evidence';
  }
}

export function formatLifecycleLabel(lifecycle) {
  switch (String(lifecycle || '').toUpperCase()) {
    case 'EMERGING':
      return 'Emerging Hotspot';
    case 'PERSISTENT':
      return 'Persistent Hotspot';
    case 'RECURRING_INFRASTRUCTURE':
      return 'Recurring Infrastructure';
    case 'HIGH_FREQUENCY':
      return 'High Frequency';
    default:
      return 'Monitoring';
  }
}

export function formatReviewStatusLabel(status) {
  switch (String(status || '').toUpperCase()) {
    case 'VERIFIED_BY_OFFICIAL':
      return 'Verified Finding';
    case 'REJECTED_BY_OFFICIAL':
      return 'Hypothesis Rejected';
    case 'NEEDS_FIELD_INSPECTION':
      return 'Inspection Required';
    default:
      return 'Awaiting Human Review';
  }
}

export function formatTrendLabel(trendDirection, trendChangePct) {
  const dir = String(trendDirection || '').toUpperCase();
  if (dir === 'NEW') return 'New in window';
  if (dir === 'INCREASING') return trendChangePct != null ? `Increasing (+${trendChangePct}%)` : 'Increasing';
  if (dir === 'DECREASING') return trendChangePct != null ? `Decreasing (${trendChangePct}%)` : 'Decreasing';
  return 'Stable';
}

export function buildRecurrenceQueryParams(filters = {}, now = new Date()) {
  const params = buildHotspotQueryParams(filters, now);
  const pushIfSet = (key, value) => {
    if (value === undefined || value === null) return;
    const str = String(value).trim();
    if (!str || str === 'All' || str === 'ALL') return;
    params.set(key, str);
  };
  pushIfSet('classification', filters.classification);
  pushIfSet('lifecycle', filters.lifecycle);
  return params;
}

export function normalizeRecurrenceResponse(data) {
  if (!data || typeof data !== 'object') {
    return {
      source: 'LIVE_POSTGRESQL_COMPUTED',
      reviewPersistenceMode: 'POSTGRESQL_AI_AUDIT_LOG',
      generatedAt: null,
      window: { from: '', to: '', days: 90, previousFrom: '', previousTo: '' },
      dataQuality: {
        analyzedComplaints: 0,
        previousWindowComplaints: 0,
        truncatedAtMaxRows: false,
        coordinatesAvailable: false,
        geoJsonAvailable: false,
        distinctIncidentMethodology: '',
      },
      overview: {
        totalHotspots: 0,
        totalPatterns: 0,
        emergingHotspots: 0,
        persistentHotspots: 0,
        recurringPatterns: 0,
        increasingAreas: 0,
        totalSupportingComplaints: 0,
        totalDistinctIncidents: 0,
        awaitingHumanReviewCount: 0,
        verifiedFindingsCount: 0,
        analysisTimestamp: null,
      },
      patterns: [],
      hotspots: [],
      trends: { daily: [], weekly: [], monthly: [] },
    };
  }
  return {
    source: data.source || 'LIVE_POSTGRESQL_COMPUTED',
    reviewPersistenceMode: data.reviewPersistenceMode || 'POSTGRESQL_AI_AUDIT_LOG',
    generatedAt: data.generatedAt || null,
    window: data.window || { from: '', to: '', days: 90, previousFrom: '', previousTo: '' },
    dataQuality: {
      analyzedComplaints: Number(data.dataQuality?.analyzedComplaints ?? 0),
      previousWindowComplaints: Number(data.dataQuality?.previousWindowComplaints ?? 0),
      truncatedAtMaxRows: Boolean(data.dataQuality?.truncatedAtMaxRows),
      coordinatesAvailable: Boolean(data.dataQuality?.coordinatesAvailable),
      geoJsonAvailable: Boolean(data.dataQuality?.geoJsonAvailable),
      distinctIncidentMethodology: data.dataQuality?.distinctIncidentMethodology || '',
    },
    overview: {
      totalHotspots: Number(data.overview?.totalHotspots ?? 0),
      totalPatterns: Number(data.overview?.totalPatterns ?? 0),
      emergingHotspots: Number(data.overview?.emergingHotspots ?? 0),
      persistentHotspots: Number(data.overview?.persistentHotspots ?? 0),
      recurringPatterns: Number(data.overview?.recurringPatterns ?? 0),
      increasingAreas: Number(data.overview?.increasingAreas ?? 0),
      totalSupportingComplaints: Number(data.overview?.totalSupportingComplaints ?? 0),
      totalDistinctIncidents: Number(data.overview?.totalDistinctIncidents ?? 0),
      awaitingHumanReviewCount: Number(data.overview?.awaitingHumanReviewCount ?? 0),
      verifiedFindingsCount: Number(data.overview?.verifiedFindingsCount ?? 0),
      analysisTimestamp: data.overview?.analysisTimestamp || data.generatedAt || null,
    },
    patterns: Array.isArray(data.patterns) ? data.patterns : [],
    hotspots: Array.isArray(data.hotspots) ? data.hotspots : [],
    trends: {
      daily: Array.isArray(data.trends?.daily) ? data.trends.daily : [],
      weekly: Array.isArray(data.trends?.weekly) ? data.trends.weekly : [],
      monthly: Array.isArray(data.trends?.monthly) ? data.trends.monthly : [],
    },
  };
}
