/**
 * Browser-local IndexedDB persistence for PSC-VL Research Workspace sessions.
 * No network access, account sync or silent storage fallback.
 */
import { validateResearchSession } from "./research-session.js";

const DEFAULT_DB_NAME = "psc-vl-research-workspace";
const DEFAULT_DB_VERSION = 1;
const STORE_NAME = "sessions";

function requestResult(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB request failed."));
  });
}

function transactionDone(transaction) {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("IndexedDB transaction aborted."));
    transaction.onerror = () => reject(transaction.error ?? new Error("IndexedDB transaction failed."));
  });
}

export function openResearchSessionStore({
  dbName = DEFAULT_DB_NAME,
  indexedDBFactory = globalThis.indexedDB
} = {}) {
  if (!indexedDBFactory) throw new Error("IndexedDB is unavailable in this browser context.");
  if (typeof dbName !== "string" || !dbName.trim()) throw new TypeError("A database name is required.");

  let databasePromise;
  let closed = false;

  function openDatabase() {
    if (closed) return Promise.reject(new Error("Research session store is closed."));
    if (!databasePromise) {
      databasePromise = new Promise((resolve, reject) => {
        const request = indexedDBFactory.open(dbName, DEFAULT_DB_VERSION);
        request.onupgradeneeded = () => {
          const database = request.result;
          if (!database.objectStoreNames.contains(STORE_NAME)) {
            const store = database.createObjectStore(STORE_NAME, { keyPath: "sessionId" });
            store.createIndex("experimentId", "experimentId", { unique: false });
            store.createIndex("updatedAt", "updatedAt", { unique: false });
          }
        };
        request.onsuccess = () => {
          const database = request.result;
          database.onversionchange = () => {
            database.close();
            closed = true;
          };
          resolve(database);
        };
        request.onerror = () => reject(request.error ?? new Error("Could not open research session database."));
        request.onblocked = () => reject(new Error("Research session database upgrade is blocked by another open tab."));
      }).catch(error => {
        databasePromise = null;
        throw error;
      });
    }
    return databasePromise;
  }

  async function withStore(mode, operation) {
    const database = await openDatabase();
    const transaction = database.transaction(STORE_NAME, mode);
    const done = transactionDone(transaction);
    let result;
    try {
      result = await operation(transaction.objectStore(STORE_NAME));
    } catch (error) {
      try { transaction.abort(); } catch {}
      throw error;
    }
    await done;
    return result;
  }

  return Object.freeze({
    async save(session) {
      const safeSession = validateResearchSession(session);
      await withStore("readwrite", store => requestResult(store.put(safeSession)));
      return safeSession;
    },

    async get(sessionId) {
      if (typeof sessionId !== "string" || !sessionId.trim()) throw new TypeError("sessionId is required.");
      const result = await withStore("readonly", store => requestResult(store.get(sessionId)));
      return result ? validateResearchSession(result) : null;
    },

    async list({ experimentId } = {}) {
      const results = await withStore("readonly", store => requestResult(
        experimentId
          ? store.index("experimentId").getAll(experimentId)
          : store.getAll()
      ));
      return results.map(validateResearchSession).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    },

    async delete(sessionId) {
      if (typeof sessionId !== "string" || !sessionId.trim()) throw new TypeError("sessionId is required.");
      await withStore("readwrite", store => requestResult(store.delete(sessionId)));
    },

    async close() {
      if (databasePromise) {
        const database = await databasePromise;
        database.close();
      }
      closed = true;
    }
  });
}
