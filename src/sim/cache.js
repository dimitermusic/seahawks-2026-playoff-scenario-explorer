const DB_NAME = "seahawks_exact_sim_cache_v1";
const STORE = "snapshots";
const MAX_ENTRIES = 15;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const s = db.createObjectStore(STORE, { keyPath: "key" });
        s.createIndex("ts", "ts");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export function makeSimKey({ seaIdx, locks, probs, gamesMeta }) {
  const gIds = gamesMeta.map((g) => `${g.hIdx}-${g.aIdx}`).join(",");
  const lStr = Array.from(locks).join("");
  const pStr = Array.from(probs, (x) => Number(x).toFixed(4)).join(",");
  return `v1|${seaIdx}|${gIds}|${lStr}|${pStr}`;
}

export async function getCachedSim(key) {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).get(key);
      req.onsuccess = () => resolve(req.result ? req.result.data : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function setCachedSim(key, data) {
  try {
    const db = await openDB();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE, "readwrite");
      const store = tx.objectStore(STORE);
      store.put({ key, data, ts: Date.now() });

      // LRU cleanup: keep only the newest MAX_ENTRIES snapshots
      const allReq = store.getAll();
      allReq.onsuccess = () => {
        const rows = allReq.result || [];
        if (rows.length > MAX_ENTRIES) {
          rows.sort((a, b) => a.ts - b.ts);
          for (let i = 0; i < rows.length - MAX_ENTRIES; i++) {
            store.delete(rows[i].key);
          }
        }
      };
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => {
        console.warn("IndexedDB cache write failed:", tx.error);
        resolve(false);
      };
    });
  } catch (err) {
    console.warn("IndexedDB cache unavailable:", err);
    return false;
  }
}
