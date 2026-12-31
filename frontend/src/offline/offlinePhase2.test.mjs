import assert from 'node:assert/strict';
import test from 'node:test';
import { getOfflineCopy } from './offlineCopy.js';
import {
  createMemoryOfflineStore,
  DRAFT_TTL_MS,
  MAX_OFFLINE_ATTACHMENT_BYTES,
  MAX_OFFLINE_ATTACHMENTS,
  validateAttachmentLimits,
} from './offlineStore.js';
import { shouldInterceptFetch, shouldStoreResponse } from './swPolicy.js';
import {
  computeBackoffMs,
  createSyncEngine,
  isEligibleForSync,
  MAX_SYNC_ATTEMPTS,
  SYNC_STATES,
} from './syncEngine.js';

const ORIGIN = 'https://sevasetu.nanded.gov.in';

test('swPolicy never caches API, CSRF, auth, SW, manifest, non-GET, or Authorization requests', () => {
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/api/v1/citizen/complaints`, origin: ORIGIN }),
    { intercept: false, strategy: 'network-only' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/api/v1/auth/csrf`, origin: ORIGIN }),
    { intercept: false, strategy: 'network-only' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/api/v1/citizen/complaints/drafts`, origin: ORIGIN }),
    { intercept: false, strategy: 'network-only' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/sw.js`, origin: ORIGIN }),
    { intercept: false, strategy: 'network-only' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/manifest.webmanifest`, origin: ORIGIN }),
    { intercept: false, strategy: 'network-only' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'POST', url: `${ORIGIN}/assets/app.js`, origin: ORIGIN }),
    { intercept: false, strategy: 'bypass' }
  );
  assert.deepEqual(
    shouldInterceptFetch({
      method: 'GET',
      url: `${ORIGIN}/assets/app.js`,
      origin: ORIGIN,
      hasAuthorization: true,
    }),
    { intercept: false, strategy: 'bypass' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/assets/app.js`, origin: ORIGIN }),
    { intercept: true, strategy: 'cache-first-static' }
  );
  assert.deepEqual(
    shouldInterceptFetch({ method: 'GET', url: `${ORIGIN}/register`, origin: ORIGIN, mode: 'navigate' }),
    { intercept: true, strategy: 'network-first-shell' }
  );
  assert.equal(shouldStoreResponse({ status: 200, type: 'basic', cacheControl: 'no-store' }), false);
  assert.equal(shouldStoreResponse({ status: 200, type: 'opaque', cacheControl: '' }), false);
  assert.equal(shouldStoreResponse({ status: 401, type: 'basic', cacheControl: '' }), false);
  assert.equal(shouldStoreResponse({ status: 200, type: 'basic', cacheControl: 'max-age=3600' }), true);
});

test('offlineStore enforces citizenId isolation, strips secret keys, caps attachments, purges TTL, and clears on logout', async () => {
  let now = 1_700_000_000_000;
  const store = createMemoryOfflineStore(() => now);

  await store.saveDraft({
    localId: 'd1',
    citizenId: 'cit-a',
    password: 'must-not-be-stored',
    csrfToken: 'must-not-be-stored',
    formData: { description: 'Water leakage near station' },
    state: SYNC_STATES.LOCAL_DRAFT,
  });

  const loadedA = await store.getDraft('d1', 'cit-a');
  assert.equal(loadedA.localId, 'd1');
  assert.equal('password' in loadedA, false);
  assert.equal('csrfToken' in loadedA, false);
  assert.equal(await store.getDraft('d1', 'cit-b'), null);
  assert.deepEqual(await store.listDrafts('cit-b'), []);

  await assert.rejects(
    () => store.saveDraft({ localId: 's1', citizenId: 'cit-a', sensitiveExcluded: true }),
    /OFFLINE_STORAGE_DISABLED/
  );

  assert.equal(validateAttachmentLimits(new Array(MAX_OFFLINE_ATTACHMENTS + 1).fill({ size: 10 })).valid, false);
  assert.equal(validateAttachmentLimits([{ size: MAX_OFFLINE_ATTACHMENT_BYTES + 1 }]).valid, false);

  now += DRAFT_TTL_MS + 1;
  assert.equal(await store.purgeExpiredDrafts(), 1);
  assert.deepEqual(await store.listDrafts('cit-a'), []);

  await store.saveDraft({ localId: 'd2', citizenId: 'cit-a', state: SYNC_STATES.QUEUED_SYNC });
  await store.saveDraft({ localId: 'd3', citizenId: 'cit-b', state: SYNC_STATES.QUEUED_SYNC });
  assert.equal(await store.clearCitizenDrafts('cit-a'), 1);
  assert.deepEqual(await store.listDrafts('cit-a'), []);
  assert.equal((await store.listDrafts('cit-b')).length, 1);
});

test('syncEngine NEVER auto-confirms without explicit citizen confirmation', async () => {
  const store = createMemoryOfflineStore(() => 1000);
  let confirmCalls = 0;
  await store.saveDraft({
    localId: 'l1',
    citizenId: 'cit-1',
    formData: { category: 'WATER_SUPPLY', subCategory: 'Leak', location: 'Main Rd', description: 'Water pipe burst here' },
    explicitlyConfirmed: false,
    confirmIdempotencyKey: 'idem-1',
    state: SYNC_STATES.QUEUED_SYNC,
  });

  const engine = createSyncEngine({
    store,
    clock: () => 1000,
    api: {
      createComplaintDraft: async () => ({ draftId: 'srv-1', updatedAt: '2026-12-30T10:00:00Z', duplicateCandidates: [] }),
      patchComplaintDraft: async () => ({ draftId: 'srv-1', updatedAt: '2026-12-30T10:00:00Z', duplicateCandidates: [] }),
      uploadDraftAttachments: async () => ({ attachments: [] }),
      confirmDraft: async () => {
        confirmCalls += 1;
        return { referenceId: 'NMC-2026-999999' };
      },
    },
  });

  const [res] = await engine.syncAll('cit-1');
  assert.equal(confirmCalls, 0);
  assert.equal(res.state, SYNC_STATES.LOCAL_DRAFT);
  assert.equal(res.draftId, 'srv-1');
});

test('syncEngine preserves confirmIdempotencyKey across retries, honors duplicates pause, 401 pause, and 409 conflict', async () => {
  let now = 10_000;
  const store = createMemoryOfflineStore(() => now);
  const seenKeys = [];
  let failOnce = true;
  let uploadCalls = 0;

  await store.saveDraft({
    localId: 'ok1',
    citizenId: 'cit-1',
    formData: { category: 'WATER_SUPPLY', subCategory: 'Leak', location: 'Road 1', description: 'Pipe leaking heavily here' },
    attachments: [{ id: 'a1', blob: { size: 100 }, sha256: 'hash-1' }],
    explicitlyConfirmed: true,
    duplicateAcknowledged: false,
    confirmIdempotencyKey: 'stable-idem-key-1',
    state: SYNC_STATES.QUEUED_SYNC,
  });

  const engine = createSyncEngine({
    store,
    clock: () => now,
    api: {
      createComplaintDraft: async () => ({ draftId: 'srv-ok', updatedAt: '2026-12-30T10:00:00Z', duplicateCandidates: [] }),
      patchComplaintDraft: async () => ({ draftId: 'srv-ok', updatedAt: '2026-12-30T10:00:01Z', duplicateCandidates: [] }),
      uploadDraftAttachments: async () => {
        uploadCalls += 1;
        return { attachments: [{ attachmentId: 'att-1' }] };
      },
      confirmDraft: async (_id, _body, key) => {
        seenKeys.push(key);
        if (failOnce) {
          failOnce = false;
          throw { kind: 'timeout', status: 0 };
        }
        return { referenceId: 'NMC-2026-000123' };
      },
    },
  });

  const [first] = await engine.syncAll('cit-1');
  assert.equal(first.state, SYNC_STATES.FAILED_RETRYABLE);
  assert.equal(first.attemptCount, 1);
  assert.equal(isEligibleForSync(first, { now }), false);
  now = first.nextRetryAt;
  const [second] = await engine.syncAll('cit-1');
  assert.equal(second.state, SYNC_STATES.SYNCED);
  assert.equal(second.referenceId, 'NMC-2026-000123');
  assert.deepEqual(seenKeys, ['stable-idem-key-1', 'stable-idem-key-1']);
  assert.equal(uploadCalls, 1);

  // Unacknowledged duplicate candidate pauses in needs_review
  await store.saveDraft({
    localId: 'dup1',
    citizenId: 'cit-2',
    explicitlyConfirmed: true,
    duplicateAcknowledged: false,
    confirmIdempotencyKey: 'idem-dup',
    state: SYNC_STATES.QUEUED_SYNC,
    formData: { description: 'Drainage blocked on street' },
  });
  const dupEngine = createSyncEngine({
    store,
    clock: () => now,
    api: {
      createComplaintDraft: async () => ({
        draftId: 'srv-dup',
        updatedAt: '2026-12-30T10:00:00Z',
        duplicateCandidates: [{ referenceId: 'NMC-2026-000002' }],
      }),
      patchComplaintDraft: async () => ({}),
      uploadDraftAttachments: async () => ({ attachments: [] }),
      confirmDraft: async () => {
        throw new Error('must not confirm unacknowledged duplicate');
      },
    },
  });
  const [dupRes] = await dupEngine.syncAll('cit-2');
  assert.equal(dupRes.state, SYNC_STATES.NEEDS_REVIEW);
  assert.equal(dupRes.lastErrorCode, 'DUPLICATE_ACK_REQUIRED');

  // 401 pauses queue immediately without losing items
  await store.saveDraft({ localId: 'u1', citizenId: 'cit-3', state: SYNC_STATES.QUEUED_SYNC, explicitlyConfirmed: false, formData: {} });
  await store.saveDraft({ localId: 'u2', citizenId: 'cit-3', state: SYNC_STATES.QUEUED_SYNC, explicitlyConfirmed: false, formData: {} });
  let authAttempts = 0;
  const authEngine = createSyncEngine({
    store,
    clock: () => now,
    api: {
      createComplaintDraft: async () => {
        authAttempts += 1;
        throw { status: 401, code: 'AUTH_REQUIRED' };
      },
      patchComplaintDraft: async () => ({}),
      uploadDraftAttachments: async () => ({ attachments: [] }),
      confirmDraft: async () => ({}),
    },
  });
  const authResults = await authEngine.syncAll('cit-3');
  assert.equal(authAttempts, 1);
  assert.equal(authResults[0].state, SYNC_STATES.NEEDS_AUTH);
  assert.equal((await store.listDrafts('cit-3')).length, 2);

  // 409 conflict pauses with DRAFT_CONFLICT
  await store.saveDraft({
    localId: 'c1',
    citizenId: 'cit-4',
    draftId: 'srv-c1',
    serverUpdatedAt: '2026-12-30T09:00:00Z',
    state: SYNC_STATES.QUEUED_SYNC,
    formData: {},
  });
  const conflictHeaders = [];
  const conflictEngine = createSyncEngine({
    store,
    clock: () => now,
    api: {
      createComplaintDraft: async () => ({}),
      patchComplaintDraft: async (_id, _body, opts) => {
        conflictHeaders.push(opts?.expectedUpdatedAt);
        throw { status: 409, code: 'DRAFT_CONFLICT' };
      },
      uploadDraftAttachments: async () => ({ attachments: [] }),
      confirmDraft: async () => ({}),
    },
  });
  const [cRes] = await conflictEngine.syncAll('cit-4');
  assert.equal(cRes.state, SYNC_STATES.CONFLICT);
  assert.equal(cRes.lastErrorCode, 'DRAFT_CONFLICT');
  assert.equal(conflictHeaders[0], '2026-12-30T09:00:00Z');
});

test('backoff honors Retry-After and max attempts caps runaway retries', () => {
  assert.equal(computeBackoffMs(1, null), 5_000);
  assert.equal(computeBackoffMs(1, 120), 120_000);
  assert.equal(isEligibleForSync({ state: SYNC_STATES.FAILED_RETRYABLE, attemptCount: MAX_SYNC_ATTEMPTS }, { now: 999999999 }), false);
});

test('trilingual offline copy provides complete en/hi/mr labels for all sync states', () => {
  for (const lang of ['English', 'Hindi', 'Marathi']) {
    const copy = getOfflineCopy(lang);
    for (const state of Object.values(SYNC_STATES)) {
      assert.equal(typeof copy.states[state], 'string');
      assert.ok(copy.states[state].length > 0);
    }
    assert.ok(copy.errors.DUPLICATE_ACK_REQUIRED.length > 0);
    assert.ok(copy.errors.DRAFT_CONFLICT.length > 0);
    assert.ok(copy.errors.AUTH_REQUIRED.length > 0);
  }
});
