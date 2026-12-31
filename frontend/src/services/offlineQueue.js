// Extension 05: IndexedDB offline-first complaint draft & submission queue.
// Never stores passwords, JWT access tokens, refresh tokens, or MFA secrets.

const DB_NAME = 'jana-seva-offline';
const STORE_NAME = 'pendingSubmissions';
const DB_VERSION = 1;

export const OFFLINE_STATES = {
  DRAFT: 'DRAFT',
  UNSUBMITTED: 'UNSUBMITTED',
  PENDING_SYNC: 'PENDING_SYNC',
  SUBMITTING: 'SUBMITTING',
  SUBMITTED: 'SUBMITTED',
  FAILED_RETRYABLE: 'FAILED_RETRYABLE',
  ACTION_REQUIRED: 'ACTION_REQUIRED'
};

export const OFFLINE_NOTICE =
  'Your complaint is saved locally but has not yet been submitted to the municipal server.';

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'clientSubmissionId' });
        store.createIndex('actorScope', 'actorScope', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function createClientSubmissionId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `sub-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

export async function saveOfflineDraft(actorScope, payload) {
  const db = await openDb();
  const record = {
    clientSubmissionId: payload.clientSubmissionId || createClientSubmissionId(),
    actorScope: actorScope || 'ANON',
    state: OFFLINE_STATES.PENDING_SYNC,
    attempts: 0,
    updatedAt: new Date().toISOString(),
    payload: {
      municipalityId: payload.municipalityId,
      wardId: payload.wardId,
      categoryId: payload.categoryId,
      title: payload.title,
      description: payload.description,
      language: payload.language || 'EN',
      locationText: payload.locationText || ''
    }
  };
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve(record);
    tx.onerror = () => reject(tx.error);
  });
}

export async function listOfflineDrafts(actorScope) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const idx = tx.objectStore(STORE_NAME).index('actorScope');
    const req = idx.getAll(actorScope || 'ANON');
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteOfflineDraft(clientSubmissionId) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(clientSubmissionId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}
