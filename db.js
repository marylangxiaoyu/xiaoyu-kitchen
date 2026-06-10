/* IndexedDB 封装：recipes / pantry 两个对象仓库，照片以 Blob 直接入库 */
const DB = (() => {
  const NAME = 'xiaoyu-kitchen';
  const VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('recipes')) {
          db.createObjectStore('recipes', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('pantry')) {
          db.createObjectStore('pantry', { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      const result = fn(t.objectStore(store));
      t.oncomplete = () => resolve(result.result !== undefined ? result.result : result);
      t.onerror = () => reject(t.error);
    });
  }

  return {
    async getAll(store) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    async get(store, id) {
      const db = await open();
      return new Promise((resolve, reject) => {
        const req = db.transaction(store).objectStore(store).get(id);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    },
    put(store, value) { return tx(store, 'readwrite', s => s.put(value)); },
    delete(store, id) { return tx(store, 'readwrite', s => s.delete(id)); },
    clear(store) { return tx(store, 'readwrite', s => s.clear()); },
  };
})();
