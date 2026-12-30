import {
  buildComplaintTimeline,
  DEMO_COMPLAINTS,
  findDemoComplaint
} from '../data/demoComplaints.js';

export const CITIZEN_SERVICE_MODES = Object.freeze({
  DEMO: 'demo',
  API: 'api'
});

export const DEFAULT_CITIZEN_SERVICE_MODE = CITIZEN_SERVICE_MODES.DEMO;

export { buildComplaintTimeline };

function assertSupportedMode(mode) {
  if (mode === CITIZEN_SERVICE_MODES.DEMO) {
    return;
  }
  if (mode === CITIZEN_SERVICE_MODES.API) {
    throw new Error(
      'Citizen Portal API mode is not enabled yet. Agree on docs/API_CONTRACT.md before wiring frontend/src/api/request.js.'
    );
  }
  throw new Error(`Unsupported citizen service mode: ${String(mode)}`);
}

/**
 * Handles reviewed complaint confirmation.
 * Demo mode never generates a fake reference ID or reports a completed submission.
 */
export function confirmComplaintDraft(
  draftPackage,
  { mode = DEFAULT_CITIZEN_SERVICE_MODE } = {}
) {
  assertSupportedMode(mode);

  if (!draftPackage || !draftPackage.draftPayload) {
    throw new Error('Expected a prepared complaint draft package');
  }

  return {
    mode: CITIZEN_SERVICE_MODES.DEMO,
    isDemo: true,
    isSubmitted: false,
    referenceId: null,
    messageKey: 'confirmAlert'
  };
}

/**
 * Looks up a complaint record for citizen tracking.
 * Currently backed strictly by isolated demo records in src/data/demoComplaints.js.
 */
export function lookupComplaintById(
  rawReferenceId,
  { mode = DEFAULT_CITIZEN_SERVICE_MODE } = {}
) {
  assertSupportedMode(mode);

  const trimmed = typeof rawReferenceId === 'string' ? rawReferenceId.trim() : '';
  if (!trimmed) {
    return {
      mode: CITIZEN_SERVICE_MODES.DEMO,
      isDemo: true,
      record: null,
      errorKey: 'empty'
    };
  }

  const record = findDemoComplaint(trimmed);
  return {
    mode: CITIZEN_SERVICE_MODES.DEMO,
    isDemo: true,
    record,
    errorKey: record ? '' : 'notFound'
  };
}

/**
 * Returns citizen complaint history records.
 * Currently returns isolated demonstration records clearly marked as demo data.
 */
export function getCitizenComplaintHistory({
  mode = DEFAULT_CITIZEN_SERVICE_MODE
} = {}) {
  assertSupportedMode(mode);

  return {
    mode: CITIZEN_SERVICE_MODES.DEMO,
    isDemo: true,
    records: DEMO_COMPLAINTS
  };
}

/**
 * Returns sample demo reference IDs for UI quick-select chips in demo mode.
 */
export function getDemoSampleIds() {
  return DEMO_COMPLAINTS.map((item) => item.id);
}

/**
 * Computes complaint counts across all citizen history status buckets.
 */
export function summarizeComplaints(records = []) {
  const summary = {
    total: 0,
    pending: 0,
    inProgress: 0,
    resolved: 0,
    rejected: 0
  };

  for (const record of records) {
    summary.total += 1;
    if (record?.statusKey === 'pending' || record?.statusKey === 'underReview') {
      summary.pending += 1;
    } else if (record?.statusKey === 'inProgress' || record?.statusKey === 'assigned') {
      summary.inProgress += 1;
    } else if (record?.statusKey === 'resolved') {
      summary.resolved += 1;
    } else if (record?.statusKey === 'rejected') {
      summary.rejected += 1;
    }
  }

  return summary;
}
