/* IndexedDB gallery and autosave draft. No network. */

import { databaseName } from './core.js?v=c614cb817-20261212153501';

function requestToPromise(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

export function openLibrary(pathname) {
  const name = databaseName(pathname);
  let opening = null;

  function open() {
    if (typeof indexedDB === 'undefined') {
      return Promise.reject(new Error('IndexedDB is not available'));
    }
    if (!opening) {
      opening = new Promise((resolve, reject) => {
        const req = indexedDB.open(name, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('pieces')) {
            db.createObjectStore('pieces', { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains('meta')) {
            db.createObjectStore('meta', { keyPath: 'key' });
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          // Let another tab upgrade or delete the database instead of blocking it.
          db.onversionchange = () => { db.close(); opening = null; };
          resolve(db);
        };
        req.onblocked = () => reject(new Error('IndexedDB open blocked'));
        req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
      });
    }
    return opening;
  }

  return {
    name,
    async savePiece(record) {
      const db = await open();
      await requestToPromise(db.transaction('pieces', 'readwrite').objectStore('pieces').put(record));
      return record.id;
    },
    async getPiece(id) {
      const db = await open();
      return requestToPromise(db.transaction('pieces', 'readonly').objectStore('pieces').get(id));
    },
    async listPieces() {
      const db = await open();
      const all = await requestToPromise(db.transaction('pieces', 'readonly').objectStore('pieces').getAll());
      all.sort((a, b) => String(b.updated).localeCompare(String(a.updated)));
      return all;
    },
    async deletePiece(id) {
      const db = await open();
      await requestToPromise(db.transaction('pieces', 'readwrite').objectStore('pieces').delete(id));
    },
    async saveDraft(payload) {
      const db = await open();
      await requestToPromise(db.transaction('meta', 'readwrite').objectStore('meta').put({
        key: 'draft',
        payload,
        savedAt: Date.now(),
      }));
    },
    async loadDraft() {
      const db = await open();
      return requestToPromise(db.transaction('meta', 'readonly').objectStore('meta').get('draft'));
    },
    async clearDraft() {
      const db = await open();
      await requestToPromise(db.transaction('meta', 'readwrite').objectStore('meta').delete('draft'));
    },
  };
}
