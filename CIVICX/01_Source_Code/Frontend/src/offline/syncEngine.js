// Pure-JS Offline Phase 2 Sync Engine (injectable dependencies for deterministic Node unit testing).
// Security invariants:
// - Single-flight mutex per citizenId (+ optional Web Locks API guard across tabs).
// - NEVER calls confirmDraft unless explicitlyConfirmed === true.
// - ALWAYS reuses persisted confirmIdempotencyKey on confirm retries.
// - Pauses on 401 (needs_auth) without deleting queued drafts or spamming retries.
// - Pauses on 409 (conflict) or 422 DUPLICATE_ACK_REQUIRED (needs_review).
// - Honors Retry-After on 429 and uses bounded exponential backoff on transient failures.

export const SYNC_STATES = {
  LOCAL_DRAFT: 'local_draft',
  QUEUED_SYNC: 'queued_sync',
  SYNCING: 'syncing',
  SYNCED: 'synced',
  NEEDS_AUTH: 'needs_auth',
  NEEDS_REVIEW: 'needs_review',
  CONFLICT: 'conflict',
  FAILED_RETRYABLE: 'failed_retryable',
};

export const BACKOFF_STEPS_MS = [5_000, 15_000, 60_000, 180_000, 300_000];
export const MAX_SYNC_ATTEMPTS = 5;

const inFlightByCitizen = new Map();

export function computeBackoffMs(attemptCount = 1, retryAfterSeconds = null) {
  const idx = Math.max(0, Math.min(BACKOFF_STEPS_MS.length - 1, attemptCount - 1));
  const baseMs = BACKOFF_STEPS_MS[idx];
  if (typeof retryAfterSeconds === 'number' && Number.isFinite(retryAfterSeconds) && retryAfterSeconds > 0) {
    return Math.max(baseMs, Math.min(retryAfterSeconds * 1000, 10 * 60 * 1000));
  }
  return baseMs;
}

export function isEligibleForSync(record, { now = Date.now(), force = false } = {}) {
  if (!record) return false;
  if (record.state === SYNC_STATES.SYNCED || record.state === SYNC_STATES.SYNCING) return false;
  if (record.state === SYNC_STATES.NEEDS_REVIEW || record.state === SYNC_STATES.CONFLICT) return false;
  if (record.state === SYNC_STATES.NEEDS_AUTH && !force) return false;
  if (record.state === SYNC_STATES.LOCAL_DRAFT && !force) return false;
  if (record.state === SYNC_STATES.FAILED_RETRYABLE) {
    if (!force && (record.attemptCount || 0) >= MAX_SYNC_ATTEMPTS) return false;
    if (!force && record.nextRetryAt && record.nextRetryAt > now) return false;
  }
  return (
    record.state === SYNC_STATES.QUEUED_SYNC ||
    record.state === SYNC_STATES.FAILED_RETRYABLE ||
    (force && (record.state === SYNC_STATES.LOCAL_DRAFT || record.state === SYNC_STATES.NEEDS_AUTH))
  );
}

function classifyError(err) {
  const status = err?.status || 0;
  const kind = err?.kind || '';
  const code = err?.code || '';

  if (status === 401 || code === 'AUTH_REQUIRED') {
    return { state: SYNC_STATES.NEEDS_AUTH, errorCode: 'AUTH_REQUIRED', stopQueue: true };
  }
  if (status === 409) {
    return {
      state: SYNC_STATES.CONFLICT,
      errorCode: code === 'DRAFT_ALREADY_CONFIRMED' ? 'DRAFT_ALREADY_CONFIRMED' : 'DRAFT_CONFLICT',
      stopQueue: false,
    };
  }
  if (code === 'DUPLICATE_ACK_REQUIRED') {
    return { state: SYNC_STATES.NEEDS_REVIEW, errorCode: 'DUPLICATE_ACK_REQUIRED', stopQueue: false };
  }
  if (status === 400 || status === 413 || status === 415 || status === 422) {
    return {
      state: SYNC_STATES.NEEDS_REVIEW,
      errorCode: code || 'VALIDATION_ERROR',
      stopQueue: false,
    };
  }
  if (status === 429 || status >= 500 || kind === 'network' || kind === 'timeout') {
    return { state: SYNC_STATES.FAILED_RETRYABLE, errorCode: code || kind || 'NETWORK_ERROR', stopQueue: false };
  }
  return { state: SYNC_STATES.NEEDS_REVIEW, errorCode: code || 'DEFAULT', stopQueue: false };
}

function hasUnacknowledgedDuplicates(draftResponse, record) {
  const candidates = Array.isArray(draftResponse?.duplicateCandidates)
    ? draftResponse.duplicateCandidates
    : [];
  if (candidates.length === 0) return false;
  return !record.duplicateAcknowledged;
}

export function createSyncEngine({
  store,
  api,
  clock = () => Date.now(),
  onStateChange = () => {},
  lockRunner = null,
} = {}) {
  async function runWithLock(citizenId, fn) {
    if (inFlightByCitizen.has(citizenId)) {
      return inFlightByCitizen.get(citizenId);
    }
    const runner = lockRunner
      || (typeof navigator !== 'undefined' && navigator.locks?.request
        ? (key, cb) => navigator.locks.request(key, { ifAvailable: true }, (lock) => (lock ? cb() : null))
        : (_key, cb) => cb());

    const promise = Promise.resolve()
      .then(() => runner(`nwcmc-offline-sync-${citizenId}`, fn))
      .finally(() => {
        inFlightByCitizen.delete(citizenId);
      });
    inFlightByCitizen.set(citizenId, promise);
    return promise;
  }

  async function syncOneDraft(record, { forceOverwrite = false } = {}) {
    let working = {
      ...record,
      state: SYNC_STATES.SYNCING,
      lastErrorCode: null,
    };
    working = await store.saveDraft(working);
    onStateChange(working);

    try {
      const form = working.formData || {};
      let serverDraft;
      if (working.draftId) {
        serverDraft = await api.patchComplaintDraft(
          working.draftId,
          {
            language: working.languageCode || 'en',
            departmentCode: form.category || null,
            subCategoryCode: form.subCategory || null,
            locationText: (form.location || '').trim(),
            description: (form.description || '').trim(),
          },
          forceOverwrite ? {} : { expectedUpdatedAt: working.serverUpdatedAt || undefined }
        );
      } else {
        serverDraft = await api.createComplaintDraft({
          sourceChannel: 'TEXT',
          language: working.languageCode || 'en',
          rawText: (form.description || '').trim(),
          fullName: (form.fullName || '').trim(),
          mobile: (form.mobile || '').trim(),
          departmentCode: form.category || null,
          subCategoryCode: form.subCategory || null,
          locationText: (form.location || '').trim(),
          description: (form.description || '').trim(),
        });
      }

      working = await store.saveDraft({
        ...working,
        draftId: serverDraft?.draftId || working.draftId,
        serverUpdatedAt: serverDraft?.updatedAt || working.serverUpdatedAt || null,
        serverDuplicateCandidates: serverDraft?.duplicateCandidates || [],
        serverSafetyReview: serverDraft?.safetyReview || null,
      });

      // Upload only attachments not already uploaded (by serverAttachmentId or matching SHA-256 digest).
      const attachments = Array.isArray(working.attachments) ? working.attachments : [];
      const uploadedHashes = new Set(
        attachments.filter((a) => a.uploadedAttachmentId && a.sha256).map((a) => a.sha256)
      );
      const pending = attachments.filter((a) => {
        if (!a.blob) return false;
        if (a.uploadedAttachmentId && a.uploadedDraftId === working.draftId) return false;
        if (a.sha256 && uploadedHashes.has(a.sha256)) return false;
        return true;
      });
      if (pending.length > 0 && working.draftId) {
        const files = pending.map((a) => a.blob);
        const uploadRes = await api.uploadDraftAttachments(working.draftId, files);
        const uploadedItems = Array.isArray(uploadRes?.attachments) ? uploadRes.attachments : [];
        const updatedById = new Map();
        pending.forEach((item, idx) => {
          const attId = uploadedItems[idx]?.attachmentId;
          if (attId) {
            updatedById.set(item.id, {
              ...item,
              uploadedAttachmentId: attId,
              uploadedDraftId: working.draftId,
            });
          }
        });
        const mergedAttachments = attachments.map((a) => updatedById.get(a.id) || a);
        working = await store.saveDraft({ ...working, attachments: mergedAttachments });
      }

      // STRICT CITIZEN CONFIRMATION RULE: Never confirm unless explicitly clicked by the citizen.
      if (!working.explicitlyConfirmed) {
        const saved = await store.saveDraft({
          ...working,
          state: SYNC_STATES.LOCAL_DRAFT,
          attemptCount: 0,
          nextRetryAt: null,
          lastErrorCode: null,
        });
        onStateChange(saved);
        return { record: saved, stopQueue: false };
      }

      // Pause if server detected similar/duplicate complaints that citizen has not acknowledged.
      if (hasUnacknowledgedDuplicates(serverDraft, working)) {
        const reviewRec = await store.saveDraft({
          ...working,
          state: SYNC_STATES.NEEDS_REVIEW,
          lastErrorCode: 'DUPLICATE_ACK_REQUIRED',
        });
        onStateChange(reviewRec);
        return { record: reviewRec, stopQueue: false };
      }

      // Always send the persisted confirmIdempotencyKey so retries cannot create duplicate complaints.
      const idempotencyKey = working.confirmIdempotencyKey;
      if (!idempotencyKey) {
        const reviewRec = await store.saveDraft({
          ...working,
          state: SYNC_STATES.NEEDS_REVIEW,
          lastErrorCode: 'VALIDATION_ERROR',
        });
        onStateChange(reviewRec);
        return { record: reviewRec, stopQueue: false };
      }

      const confirmed = await api.confirmDraft(
        working.draftId,
        {
          confirmed: true,
          acknowledgeDuplicateWarning: Boolean(working.duplicateAcknowledged),
          finalFields: {
            departmentCode: form.category || null,
            subCategoryCode: form.subCategory || null,
            locationText: (form.location || '').trim(),
            description: (form.description || '').trim(),
          },
        },
        idempotencyKey
      );

      if (confirmed?.referenceId && working.policyPayload && typeof api.submitComplaintPolicyAnswers === 'function') {
        try {
          await api.submitComplaintPolicyAnswers(confirmed.referenceId, working.policyPayload);
        } catch {
          // Do not fail an already-confirmed complaint; policy details can be completed from Track page.
        }
      }

      const done = await store.saveDraft({
        ...working,
        state: SYNC_STATES.SYNCED,
        referenceId: confirmed?.referenceId || null,
        confirmedAt: confirmed?.confirmedAt || new Date(clock()).toISOString(),
        attemptCount: 0,
        nextRetryAt: null,
        lastErrorCode: null,
      });
      onStateChange(done);
      return { record: done, stopQueue: false };
    } catch (err) {
      const classified = classifyError(err);
      const nextAttempts =
        classified.state === SYNC_STATES.FAILED_RETRYABLE
          ? (working.attemptCount || 0) + 1
          : (working.attemptCount || 0);
      const nextRetryAt =
        classified.state === SYNC_STATES.FAILED_RETRYABLE
          ? clock() + computeBackoffMs(nextAttempts, err?.retryAfterSeconds ?? null)
          : null;
      const updated = await store.saveDraft({
        ...working,
        state: classified.state,
        attemptCount: nextAttempts,
        nextRetryAt,
        lastErrorCode: classified.errorCode,
      });
      onStateChange(updated);
      return { record: updated, stopQueue: classified.stopQueue };
    }
  }

  async function syncAll(citizenId, { force = false, onlyLocalId = null, forceOverwrite = false } = {}) {
    if (!citizenId) return [];
    const lockedResult = await runWithLock(citizenId, async () => {
      await store.purgeExpiredDrafts();
      const drafts = await store.listDrafts(citizenId);
      const now = clock();
      const targets = drafts.filter((rec) => {
        if (onlyLocalId && rec.localId !== onlyLocalId) return false;
        return isEligibleForSync(rec, { now, force });
      });
      const results = [];
      for (const rec of targets) {
        const { record: updated, stopQueue } = await syncOneDraft(rec, { forceOverwrite });
        results.push(updated);
        if (stopQueue) break;
      }
      return results;
    });
    return lockedResult || [];
  }

  return { syncAll, syncOneDraft };
}
