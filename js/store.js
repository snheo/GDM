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
    await store.fillLaterFields();
    await store.applyNewSchedule();
    await store.fillRecs();
    await store.fillVault();
    await store.fillExtra();
    await store.fillFilm();
    await store.fillReel();
  },

  // 내 PC 에만 있는 구성표(private-reel.js)를 설정에 옮겨 적어요. 파일이 없으면 아무 일도 하지 않아요.
  async fillReel() {
    if (location.protocol === 'https:') return;
    try {
      const { REEL } = await import(`./private-reel.js?t=${Date.now()}`);
      if (store.setting('reel')?.ver !== REEL.ver) await store.setSetting('reel', REEL);
    } catch { /* 파일이 없으면 그대로 */ }
  },

  // 여행 영상의 구성(private-video.js)을 설정에 옮겨 적어요. 내 PC 에만 있는 파일이라, 폰에는 내보내기 파일로 전해져요.
  // 내가 쓴 글과 올린 사진은 'film:장면이름' 에 따로 있어서 그대로예요.
  async fillFilm() {
    if (location.protocol === 'https:') return;
    try {
      const { FILM } = await import(`./private-video.js?t=${Date.now()}`);
      if (store.setting('film')?.ver !== FILM.ver) await store.setSetting('film', FILM);
    } catch { /* 파일이 없으면 그대로 */ }
  },

  // 추천 목록(private-recs.js)이 새로 만들어졌으면 옮겨 적어요. 직접 고치거나 지운 곳은 그대로 둬요.
  async fillRecs() {
    if (location.protocol === 'https:') return;
    const seed = await loadSeed();
    if (!seed?.recs || store.setting('recsRev') === seed.recsRev) return;
    const removed = new Set(store.setting('recsRemoved') || []);
    const mine = new Map(mem.recs.map((r) => [r.id, r]));
    const fresh = new Set(seed.recs.map((r) => r.id));
    const now = Date.now();
    const rows = seed.recs.filter((r) => !removed.has(r.id) && !mine.get(r.id)?.edited).map((r) => ({ ...r, updatedAt: now }));
    for (const r of mem.recs) if (r.src === 'seed' && !r.edited && !fresh.has(r.id)) await db.delete('recs', r.id);
    await db.putMany('recs', rows);
    await store.reload();
    await store.setSetting('recsRev', seed.recsRev);
  },

  // 보관함 폴더와 파일(private-vault.js + private-files/)을 옮겨 적어요. 내 PC 에서만 해요.
  // 처음에는 이미 있던 항목을 모두 '기타' 폴더에 담아요. 그 뒤로는 내가 옮긴 자리를 건드리지 않고 새 파일만 더해요.
  // 폴더만 옮긴 줄은 고친 시각을 그대로 둬야 다음 일정 갱신 때 '직접 고친 줄'로 여기지 않아요.
  async fillVault() {
    if (location.protocol === 'https:') return;
    const seed = await loadSeed();
    if (!seed?.vaultRev || !store.trip() || store.setting('vaultRev') === seed.vaultRev) return;
    const first = !store.setting('vaultRev');
    const attached = new Map((await db.getAll('files')).map((f) => [f.id, f.name]));
    const folderOf = new Map(seed.vaultFiles.map((f) => [f.name, f.folder]));
    if (first) {
      for (const v of mem.vault) await db.put('vault', { ...v, folder: folderOf.get(attached.get(v.fileId)) || '기타' });
    }
    const added = new Set(store.setting('vaultAdded') || []); // 한 번 넣은 파일은 지워도 다시 넣지 않아요
    const have = new Set(mem.vault.map((v) => attached.get(v.fileId)).filter(Boolean));
    let failed = false;
    for (const f of seed.vaultFiles) {
      if (added.has(f.key)) continue;
      if (!have.has(f.name)) {
        const res = await fetch(f.path, { cache: 'no-store' }).catch(() => null);
        if (!res?.ok) { failed = true; continue; }
        const blob = new Blob([await res.arrayBuffer()], { type: f.type });
        const now = Date.now();
        await db.put('files', { id: `vff-${f.key}`, name: f.name, type: f.type, size: blob.size, blob, updatedAt: now });
        await db.put('vault', { id: `vf-${f.key}`, tripId: store.trip().id, kind: f.type === 'application/pdf' ? 'pdf' : 'img', title: f.name.replace(/\.[^.]+$/, ''),
          tag: '', body: '', sensitive: false, fileId: `vff-${f.key}`, area: '', folder: f.folder, updatedAt: now });
      }
      added.add(f.key);
    }
    await store.reload();
    const mine = first ? [] : (store.setting('vaultFolders') || []);
    await store.setSetting('vaultFolders', [...new Set([...mine, ...seed.vaultFolders])]);
    await store.setSetting('vaultAdded', [...added]);
    if (!failed) await store.setSetting('vaultRev', seed.vaultRev);
  },

  // 때가 되면 나타나는 메뉴의 내용: 앱에 함께 들어 있는 파일에서 설정에 옮겨 적어요.
  async fillExtra() {
    try {
      // 내 PC 에서는 고친 내용이 바로 읽히게, 배포본에서는 미리 저장해 둔 파일을 그대로(오프라인) 읽어요
      const { EXTRA } = await import(location.protocol === 'https:' ? './extra-content.js' : `./extra-content.js?t=${Date.now()}`);
      if (store.setting('extra')?.ver !== EXTRA.ver) await store.setSetting('extra', EXTRA);
    } catch { /* 파일이 없으면 그대로 */ }
  },

  // 나중에 생긴 항목(지도 링크, 교통편의 수하물·예약번호)은 이미 채워 둔 내 PC 데이터에 한 번 옮겨 적어요.
  // 직접 적은 값은 건드리지 않아요. (배포본에는 데이터 파일이 없어요)
  async fillLaterFields() {
    const trip = mem.trips?.[0];
    if (!trip || location.protocol === 'https:') return;
    const bare = mem.transports.filter((t) => t.baggage === undefined);
    if (trip.mapLink !== undefined && !bare.length) return;
    const seed = await loadSeed();
    if (!seed) return;
    const link = seed.trips?.find((t) => t.id === trip.id)?.mapLink;
    if (trip.mapLink === undefined && link) await store.save('trips', { ...trip, mapLink: link });
    for (const t of bare) {
      const from = seed.transports?.find((x) => x.title === t.title && x.date === t.date);
      if (!from || from.baggage === undefined) continue;
      // 수하물 규정을 확인하라던 예전 메모는 새 값으로 바꿔요
      const memo2 = { '좌석·수하물 규정 확인 필요': '좌석 확인 필요', '수하물 규정 확인 필요': '' }[t.memo2] ?? t.memo2;
      await store.save('transports', { ...t, baggage: from.baggage, ref: t.ref || from.ref, memo2 });
    }
  },

  // 내 PC 전용 데이터의 일정이 새 판(rev)이 되면 일정·교통·숙소·보관함·체크리스트를 한 번 바꿔요.
  // 지출·기록·첨부는 그대로이고, 직접 적거나 고친 줄(티켓을 붙인 교통 포함)은 남겨요. (배포본에는 데이터 파일이 없어요)
  async applyNewSchedule() {
    const trip = mem.trips?.[0];
    if (!trip || location.protocol === 'https:') return;
    const seed = await loadSeed();
    const freshTrip = seed?.trips?.find((t) => t.id === trip.id);
    if (!seed?.rev || !freshTrip || store.setting('seedRev') === seed.rev) return;
    try {
      localStorage.setItem('gdm-schedule-backup', JSON.stringify({ at: Date.now(), days: trip.days, plans: mem.plans, transports: mem.transports, stays: mem.stays, vault: mem.vault, checklist: mem.checklist }));
    } catch { /* 저장 공간이 없어도 계속해요 */ }

    const now = Date.now();
    const keys = { plans: (r) => `${r.day}|${r.seedName || r.name}`, transports: (r) => `${r.date}|${r.title}`, stays: (r) => r.name, vault: (r) => r.title, checklist: (r) => r.text };
    for (const [table, keyFn] of Object.entries(keys)) {
      const old = mem[table];
      // 처음 채울 때 생긴 줄은 모두 시각이 같아요. 그 시각이 아니면 직접 적거나 고친 줄이에요.
      const count = new Map();
      old.forEach((r) => count.set(r.updatedAt, (count.get(r.updatedAt) || 0) + 1));
      const [stamp, many] = [...count].sort((a, b) => b[1] - a[1])[0] || [];
      const touched = (r) => many < 2 || r.updatedAt !== stamp;
      const byKey = new Map(old.map((r) => [keyFn(r), r]));
      const used = new Set();
      const rows = seed[table].map((f) => {
        const mine = byKey.get(keyFn(f));
        if (!mine) return { ...f, updatedAt: now };
        used.add(mine.id);
        if (table === 'checklist') return { ...f, id: mine.id, done: touched(mine) ? mine.done : mine.done || f.done, updatedAt: now };
        if (touched(mine)) return table === 'plans' ? { ...mine, order: f.order } : mine;
        return { ...f, id: mine.id, ...(mine.folder !== undefined ? { folder: mine.folder } : {}), updatedAt: now };
      });
      const extra = old.filter((r) => !used.has(r.id) && (touched(r) || r.fileId))
        .map((r, i) => (table === 'plans' ? { ...r, order: 100 + i } : r));
      await db.clear(table);
      await db.putMany(table, [...rows, ...extra]);
    }

    const days = freshTrip.days.map((f) => {
      const mine = trip.days.find((d) => d.n === f.n);
      if (!mine) return f;
      const { missions, missionDone, photoDone, celebrateDone } = mine;
      return { ...f, missions, missionDone, photoDone, celebrateDone };
    });
    await store.save('trips', { ...trip, days: [...days, ...trip.days.filter((d) => !freshTrip.days.some((f) => f.n === d.n))] });
    const weather = seed.settings.find((x) => x.key === 'weatherData');
    if (weather) await store.setSetting('weatherData', weather.value);
    await store.setSetting('seedRev', seed.rev);
    await store.reload();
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
    await store.fillVault();
    await store.fillFilm();
    await store.fillReel();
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
