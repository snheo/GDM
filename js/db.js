// IndexedDB(브라우저 안의 데이터베이스)를 쉽게 쓰기 위한 얇은 포장 파일.
// 여기에는 "저장/읽기/삭제" 같은 기본 동작만 있어요. 앱의 규칙은 store.js 에 있어요.

const DB_NAME = 'gildongmu-db';
const DB_VERSION = 2; // 테이블을 늘리면 올려요

// 테이블(Object Store) 목록. 'settings' 는 key 로, 나머지는 id 로 찾아요.
export const TABLES = ['trips', 'plans', 'transports', 'stays', 'vault', 'files', 'checklist', 'expenses', 'journal', 'photos', 'recs', 'settings'];
const KEY_PATH = { settings: 'key' };

let opening = null;
function open() {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const database = req.result;
      for (const t of TABLES) {
        if (!database.objectStoreNames.contains(t)) database.createObjectStore(t, { keyPath: KEY_PATH[t] || 'id' });
      }
    };
    req.onsuccess = () => {
      // 다른 탭이 새 버전을 열면 비켜 줘요
      req.result.onversionchange = () => { req.result.close(); opening = null; };
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
  });
  return opening;
}

const wrap = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

async function run(table, mode, fn) {
  const database = await open();
  const t = database.transaction(table, mode);
  const done = new Promise((resolve, reject) => {
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
  const out = await fn(t.objectStore(table));
  await done;
  return out;
}

export const db = {
  getAll: (table) => run(table, 'readonly', (s) => wrap(s.getAll())),
  get: (table, id) => run(table, 'readonly', (s) => wrap(s.get(id))),
  keys: (table) => run(table, 'readonly', (s) => wrap(s.getAllKeys())),
  put: (table, row) => run(table, 'readwrite', (s) => wrap(s.put(row))),
  putMany: (table, rows) => run(table, 'readwrite', async (s) => { rows.forEach((r) => s.put(r)); }),
  delete: (table, id) => run(table, 'readwrite', (s) => wrap(s.delete(id))),
  clear: (table) => run(table, 'readwrite', (s) => wrap(s.clear())),
  count: (table) => run(table, 'readonly', (s) => wrap(s.count())),
};
