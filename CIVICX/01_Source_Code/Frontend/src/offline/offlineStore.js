// Secure citizen-scoped IndexedDB offline draft & attachment store (zero external dependencies).
// Security invariants:
// - Strictly scoped by authenticated citizenId (never anonymous global bucket).
// - Hard TTL of 24 hours; expired records are purged automatically.
// - Never stores passwords, cookies, access tokens, or CSRF tokens.
// - Hard attachment caps: 5 photos x 5 MB each.

export const DB_NAME = 'nwcmc_offline_v1';
export const DB_VERSION = 1;
export const STORE_NAME = 'drafts';
export const DRAFT_TTL_MS = 24 * 60 * 60 * 1000;
export const MAX_OFFLINE_ATTACHMENTS = 5;
export const MAX_OFFLINE_ATTACHMENT_BYTES = 5 * 1024 * 1024;

const FORBIDDEN_KEY_RE = /(?:password|csrf|cookie|sessionid|authorization|accesstoken|refreshtoken)/i;

function sanitizeNoSecrets(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (typeof Blob !== 'undefined' && obj instanceof Blob) return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeNoSecrets);
  const clean = {};
  for (const [k, v] of Object.entries(obj)) {
    if (FORBIDDEN_KEY_RE.test(k)) continue;
    clean[k] = sanitizeNoSecrets(v);
  }
  return clean;
}

export async function computeBlobSha256(blob) {
  if (!blob || typeof blob.arrayBuffer !== 'function') return '';
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    return `${blob.name || 'file'}:${blob.size || 0}:${blob.type || ''}`;
  }
  const buffer = await blob.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function validateAttachmentLimits(attachments = []) {
  if (!Array.isArray(attachments)) return { valid: true, errorCode: null };
  if (attachments.length > MAX_OFFLINE_ATTACHMENTS) {
    return { valid: false, errorCode: 'MAX_ATTACHMENTS' };
  }
  for (const item of attachments) {
    const size = item?.blob?.size ?? item?.file?.size ?? item?.size ?? 0;
    if (size > MAX_OFFLINE_ATTACHMENT_BYTES) {
      return { valid: false, errorCode: 'MAX_ATTACHMENTS' };
    }
  }
  return { valid: true, errorCode: null };
}

function openDatabase() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'localId' });
        store.createIndex('by_citizenId', 'citizenId', { unique: false });
        store.createIndex('by_expiresAt', 'expiresAt', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB unavailable'));
  });
}

function runTx(db, mode, fn) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode);
    const store = tx.objectStore(STORE_NAME);
    let result;
    try {
      result = fn(store);
    } catch (err) {
      reject(err);
      return;
    }
    tx.oncomplete = () => resolve(result?._resolved);
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    if (result && typeof result.onsuccess !== 'undefined') {
      result.onsuccess = () => {
        result._resolved = result.result;
      };
    }
  });
}

export function createMemoryOfflineStore(clock = () => Date.now()) {
  const records = new Map();
  return {
    async saveDraft(record) {
      if (!record?.citizenId || !record?.localId) {
        throw new Error('citizenId and localId are required');
      }
      if (record.sensitiveExcluded) {
        throw new Error('OFFLINE_STORAGE_DISABLED');
      }
      const limits = validateAttachmentLimits(record.attachments);
      if (!limits.valid) {
        const err = new Error(limits.errorCode);
        err.code = limits.errorCode;
        throw err;
      }
      const now = clock();
      const safe = sanitizeNoSecrets({
        ...record,
        createdAt: record.createdAt || now,
        updatedAt: now,
        expiresAt: record.expiresAt || now + DRAFT_TTL_MS,
      });
      records.set(safe.localId, safe);
      return safe;
    },
    async getDraft(localId, citizenId) {
      const rec = records.get(localId);
      if (!rec) return null;
      if (citizenId && rec.citizenId !== citizenId) return null;
      if (rec.expiresAt && rec.expiresAt <= clock()) {
        records.delete(localId);
        return null;
      }
      return rec;
    },
    async listDrafts(citizenId) {
      if (!citizenId) return [];
      const now = clock();
      const out = [];
      for (const [id, rec] of records.entries()) {
        if (rec.expiresAt && rec.expiresAt <= now) {
          records.delete(id);
          continue;
        }
        if (rec.citizenId === citizenId) out.push(rec);
      }
      return out.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    },
    async deleteDraft(localId, citizenId) {
      const rec = records.get(localId);
      if (!rec) return;
      if (citizenId && rec.citizenId !== citizenId) return;
      records.delete(localId);
    },
    async clearCitizenDrafts(citizenId) {
      if (!citizenId) return 0;
      let removed = 0;
      for (const [id, rec] of records.entries()) {
        if (rec.citizenId === citizenId) {
          records.delete(id);
          removed += 1;
        }
      }
      return removed;
    },
    async purgeExpiredDrafts() {
      const now = clock();
      let removed = 0;
      for (const [id, rec] of records.entries()) {
        if (rec.expiresAt && rec.expiresAt <= now) {
          records.delete(id);
          removed += 1;
        }
      }
      return removed;
    },
    async clearAllDrafts() {
      records.clear();
    },
  };
}

export function createIndexedDbOfflineStore(clock = () => Date.now()) {
  const memoryFallback = createMemoryOfflineStore(clock);

  async function withDb(fn, fallbackFn) {
    let db = null;
    try {
      db = await openDatabase();
    } catch {
      return fallbackFn();
    }
    if (!db) return fallbackFn();
    try {
      return await fn(db);
    } finally {
      db.close();
    }
  }

  return {
    async saveDraft(record) {
      if (!record?.citizenId || !record?.localId) {
        throw new Error('citizenId and localId are required');
      }
      if (record.sensitiveExcluded) {
        const err = new Error('OFFLINE_STORAGE_DISABLED');
        err.code = 'OFFLINE_STORAGE_DISABLED';
        throw err;
      }
      const limits = validateAttachmentLimits(record.attachments);
      if (!limits.valid) {
        const err = new Error(limits.errorCode);
        err.code = limits.errorCode;
        throw err;
      }
      const now = clock();
      const safe = sanitizeNoSecrets({
        ...record,
        createdAt: record.createdAt || now,
        updatedAt: now,
        expiresAt: record.expiresAt || now + DRAFT_TTL_MS,
      });
      await withDb(
        (db) => runTx(db, 'readwrite', (store) => store.put(safe)),
        () => memoryFallback.saveDraft(safe)
      );
      return safe;
    },

    async getDraft(localId, citizenId) {
      if (!localId) return null;
      const rec = await withDb(
        (db) => runTx(db, 'readonly', (store) => store.get(localId)),
        () => memoryFallback.getDraft(localId, citizenId)
      );
      if (!rec) return null;
      if (citizenId && rec.citizenId !== citizenId) return null;
      if (rec.expiresAt && rec.expiresAt <= clock()) {
        await this.deleteDraft(localId, citizenId);
        return null;
      }
      return rec;
    },

    async listDrafts(citizenId) {
      if (!citizenId) return [];
      const rows = await withDb(
        (db) => runTx(db, 'readonly', (store) => store.index('by_citizenId').getAll(citizenId)),
        () => memoryFallback.listDrafts(citizenId)
      );
      const now = clock();
      const active = [];
      for (const rec of rows || []) {
        if (rec.expiresAt && rec.expiresAt <= now) {
          await this.deleteDraft(rec.localId, citizenId).catch(() => {});
          continue;
        }
        active.push(rec);
      }
      return active.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    },

    async deleteDraft(localId, citizenId) {
      if (!localId) return;
      const existing = await withDb(
        (db) => runTx(db, 'readonly', (store) => store.get(localId)),
        () => memoryFallback.getDraft(localId, citizenId)
      );
      if (!existing) return;
      if (citizenId && existing.citizenId !== citizenId) return;
      await withDb(
        (db) => runTx(db, 'readwrite', (store) => store.delete(localId)),
        () => memoryFallback.deleteDraft(localId, citizenId)
      );
    },

    async clearCitizenDrafts(citizenId) {
      if (!citizenId) return 0;
      const rows = await withDb(
        (db) => runTx(db, 'readonly', (store) => store.index('by_citizenId').getAll(citizenId)),
        () => memoryFallback.listDrafts(citizenId)
      );
      let count = 0;
      for (const rec of rows || []) {
        await withDb(
          (db) => runTx(db, 'readwrite', (store) => store.delete(rec.localId)),
          () => memoryFallback.deleteDraft(rec.localId, citizenId)
        );
        count += 1;
      }
      await memoryFallback.clearCitizenDrafts(citizenId);
      return count;
    },

    async purgeExpiredDrafts() {
      const now = clock();
      const rows = await withDb(
        (db) => runTx(db, 'readonly', (store) => store.getAll()),
        () => []
      );
      let count = 0;
      for (const rec of rows || []) {
        if (rec.expiresAt && rec.expiresAt <= now) {
          await withDb(
            (db) => runTx(db, 'readwrite', (store) => store.delete(rec.localId)),
            () => Promise.resolve()
          );
          count += 1;
        }
      }
      count += await memoryFallback.purgeExpiredDrafts();
      return count;
    },

    async clearAllDrafts() {
      await withDb(
        (db) => runTx(db, 'readwrite', (store) => store.clear()),
        () => memoryFallback.clearAllDrafts()
      );
      await memoryFallback.clearAllDrafts();
    },
  };
}

export const defaultOfflineStore = createIndexedDbOfflineStore();
