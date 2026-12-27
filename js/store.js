// 앱의 "데이터 창고". 화면들은 IndexedDB 를 직접 만지지 않고 이 파일의 함수만 써요.
// 읽기는 메모리(빠름), 쓰기는 메모리 + IndexedDB 에 같이 저장해요.
import { db, TABLES } from './db.js';
import { uid } from './utils.js';
import { loadSeed } from './seed.js';

const mem = {}; // 테이블 이름 → 행 배열 (files 는 용량이 커서 메모리에 두지 않아요)
const MEM_TABLES = TABLES.filter((t) => t !== 'files');
const keyOf = (row) => row.id ?? row.key;

export const store = {
  // 앱을 켤 때 한 번: DB 에서 읽어오고, 처음이면 내 데이터(private-seed.js)가 있을 때만 채워요.
  async init() {
    await store.reload();
    if (!mem.settings.find((s) => s.key === 'seeded')) {
      await store.fillFromSeed();
      await store.setSetting('seeded', 1);
    }
    await store.fillMapLink();
    await store.fillExtra();
  },

  // 때가 되면 나타나는 메뉴의 내용: 내 PC 전용 파일에서 설정에 옮겨 적어요. 다른 폰에는 데이터 가져오기로 가요.
  async fillExtra() {
    if (location.protocol === 'https:') return; // 배포본에는 파일이 없어요
    try {
      const { EXTRA } = await import(`./private-extra.js?t=${Date.now()}`);
      if (store.setting('extra')?.ver !== EXTRA.ver) await store.setSetting('extra', EXTRA);
    } catch { /* 파일이 없으면 그대로 */ }
  },

  // 지도 링크는 나중에 생긴 항목이라, 이미 채워 둔 내 PC 데이터에는 한 번 옮겨 적어요. (배포본에는 데이터 파일이 없어요)
  async fillMapLink() {
    const trip = mem.trips?.[0];
    if (!trip || trip.mapLink !== undefined || location.protocol === 'https:') return;
    const link = (await loadSeed())?.trips?.find((t) => t.id === trip.id)?.mapLink;
    if (link) await store.save('trips', { ...trip, mapLink: link });
  },

  async reload() {
    for (const t of MEM_TABLES) mem[t] = await db.getAll(t);
  },

  // private-seed.js 가 있으면 그 내용으로 모든 테이블을 채워요. 없으면 false.
  async fillFromSeed() {
    const seed = await loadSeed();
    if (!seed) return false;
    for (const t of TABLES) {
      await db.clear(t);
      if (seed[t]?.length) await db.putMany(t, seed[t]);
    }
    await store.reload();
    return true;
  },

  // 모두 지우고 처음 상태로 (내 데이터 파일이 있으면 그 내용으로)
  async resetAll() {
    for (const t of TABLES) await db.clear(t);
    await store.reload();
    const filled = await store.fillFromSeed();
    await store.setSetting('seeded', 1);
    return filled;
  },

  all: (table) => mem[table] ?? [],
  byId: (table, id) => (mem[table] ?? []).find((r) => keyOf(r) === id),
  trip: () => mem.trips?.[0] ?? null,

  // 저장(추가 또는 수정). id 가 없으면 새로 만들어요.
  async save(table, row) {
    if (table !== 'settings' && !row.id) row.id = uid();
    row.updatedAt = Date.now();
    await db.put(table, row);
    if (MEM_TABLES.includes(table)) {
      const i = mem[table].findIndex((r) => keyOf(r) === keyOf(row));
      if (i < 0) mem[table].push(row); else mem[table][i] = row;
    }
    return row;
  },

  async remove(table, id) {
    await db.delete(table, id);
    if (MEM_TABLES.includes(table)) mem[table] = mem[table].filter((r) => keyOf(r) !== id);
  },

  // 설정값(키-값) 읽기/쓰기
  setting: (key, def = null) => mem.settings.find((s) => s.key === key)?.value ?? def,
  setSetting: (key, value) => store.save('settings', { key, value }),
};
