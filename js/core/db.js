// Wrapper IndexedDB cho solves, sessions, media, kv
const DB_NAME = 'KanjiCubeStudioDB';
const DB_VERSION = 1;
const STORES = ['solves', 'sessions', 'media', 'kv'];

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains('solves')) {
        const s = database.createObjectStore('solves', { keyPath: 'id' });
        s.createIndex('sessionId', 'sessionId', { unique: false });
        s.createIndex('event', 'event', { unique: false });
        s.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!database.objectStoreNames.contains('sessions')) {
        const s = database.createObjectStore('sessions', { keyPath: 'id' });
        s.createIndex('event', 'event', { unique: false });
      }
      if (!database.objectStoreNames.contains('media')) {
        database.createObjectStore('media', { keyPath: 'key' });
      }
      if (!database.objectStoreNames.contains('kv')) {
        database.createObjectStore('kv', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function tx(storeName, mode, fn) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(storeName, mode);
    const store = transaction.objectStore(storeName);
    const res = fn(store);
    transaction.oncomplete = () => resolve(res && res.result !== undefined ? res.result : res);
    transaction.onerror = () => reject(transaction.error);
  });
}

export const db = {
  async get(storeName, key) {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const req = database.transaction(storeName, 'readonly').objectStore(storeName).get(key);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
  },
  async put(storeName, value) {
    return tx(storeName, 'readwrite', (s) => s.put(value));
  },
  async delete(storeName, key) {
    return tx(storeName, 'readwrite', (s) => s.delete(key));
  },
  async clear(storeName) {
    return tx(storeName, 'readwrite', (s) => s.clear());
  },
  async getAll(storeName) {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const req = database.transaction(storeName, 'readonly').objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },
  async getByIndex(storeName, indexName, key) {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const req = database.transaction(storeName, 'readonly')
        .objectStore(storeName)
        .index(indexName)
        .getAll(key);
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  },
  async bulkPut(storeName, items) {
    const database = await openDB();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      for (const item of items) store.put(item);
      transaction.oncomplete = () => resolve(true);
      transaction.onerror = () => reject(transaction.error);
    });
  },
  async getKV(key, fallback = null) {
    const row = await this.get('kv', key);
    return row ? row.value : fallback;
  },
  async setKV(key, value) {
    return this.put('kv', { key, value });
  }
};
