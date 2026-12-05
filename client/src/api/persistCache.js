// Tiny IndexedDB store for large API payloads, so a full page reload can paint from disk
// and revalidate with a 304 instead of re-downloading. Every call fails soft: no IndexedDB
// (private mode, blocked storage) just means no persistence.
const DB = "qops-cache";
const STORE = "responses";
const MAX_ENTRIES = 6; // a handful of date windows; the oldest is dropped first

let dbPromise;
const open = () => {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") return reject(new Error("no indexedDB"));
      const req = indexedDB.open(DB, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    }).catch((err) => {
      dbPromise = undefined;
      throw err;
    });
  }
  return dbPromise;
};

const run = (mode, fn) =>
  open().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const result = fn(tx.objectStore(STORE));
        tx.oncomplete = () => resolve(result?.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      })
  );

// Cached rows belong to whoever was signed in when they were saved.
const owner = () => {
  try {
    return JSON.parse(localStorage.getItem("userInfo") || "null")?._id || null;
  } catch {
    return null;
  }
};

/** Resolves to { data, etag } or null. */
export const readPersisted = async (key) => {
  const user = owner();
  if (!user) return null;
  try {
    const hit = await run("readonly", (s) => s.get(key));
    return hit && hit.user === user ? hit : null;
  } catch {
    return null;
  }
};

export const writePersisted = async (key, data, etag) => {
  const user = owner();
  if (!user || !etag) return;
  try {
    await run("readwrite", (s) => s.put({ user, data, etag, at: Date.now() }, key));
    const keys = await run("readonly", (s) => s.getAllKeys());
    if (keys.length > MAX_ENTRIES) {
      const all = await Promise.all(keys.map((k) => run("readonly", (s) => s.get(k)).then((v) => [k, v?.at || 0])));
      all.sort((a, b) => a[1] - b[1]);
      await run("readwrite", (s) => all.slice(0, all.length - MAX_ENTRIES).forEach(([k]) => s.delete(k)));
    }
  } catch {
    /* quota or blocked storage: keep working without persistence */
  }
};

export const clearPersisted = () => run("readwrite", (s) => s.clear()).catch(() => {});
