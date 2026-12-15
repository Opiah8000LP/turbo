// Browser storage, all under one prefix so "erase everything" is exact.

const PREFIX = 'rdweeb.';
const DATABASE = 'rdweeb';
export const CACHE_NAME = 'rdweeb-files';

export const prefs = {
  get(key, fallback) {
    try {
      const value = localStorage.getItem(PREFIX + key);
      return value === null ? fallback : JSON.parse(value);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* private mode or full storage: the setting lasts for this visit only */
    }
  },
};

function database() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () => request.result.createObjectStore('uploads', { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run(mode, action) {
  const db = await database();
  try {
    return await new Promise((resolve, reject) => {
      const transaction = db.transaction('uploads', mode);
      const request = action(transaction.objectStore('uploads'));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

export const uploads = {
  all: () => run('readonly', (store) => store.getAll()),
  put: (record) => run('readwrite', (store) => store.put(record)),
  remove: (id) => run('readwrite', (store) => store.delete(id)),
  clear: () => run('readwrite', (store) => store.clear()),
};

export async function eraseEverything() {
  for (const storage of [localStorage, sessionStorage]) {
    for (const key of Object.keys(storage)) {
      if (key.startsWith(PREFIX)) storage.removeItem(key);
    }
  }
  if ('indexedDB' in window) await uploads.clear().catch(() => {});
  if ('caches' in window) await caches.delete(CACHE_NAME);
}
