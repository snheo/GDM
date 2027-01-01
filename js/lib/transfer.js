// 데이터 내보내기(Export) / 가져오기(Import). 서버 없이 "파일"로만 주고받아요.
//  - 테이블별 선택, 첨부 파일별 선택, 한 파일 또는 테이블마다 따로 저장
//  - 모든 파일은 비밀번호로 암호화 (lib/crypto.js)
//  - 민감 항목(보관함에서 "민감" 표시한 것)은 기본 제외
import { keepTickets } from './tickets.js';
import { db } from '../db.js';
import { store } from '../store.js';
import { DATA_VERSION, TABLE_LABELS } from '../config.js';
import { encryptJSON, decryptJSON, toB64, fromB64 } from './crypto.js';
import { stamp } from '../utils.js';

const FILE_EXT = 'gildongmu';
const PRIVATE_ROW = /^reel(:|$)/, PRIVATE_FILE = /^rl-/; // 나만 보는 내용: 내보낼 때 빼요
const OWN_FILE = /^(quest|reel|outfit):/; // 이 기기에 있는 사진·동영상을 가리키는 설정

// 내보낼 수 있는 첨부 파일 목록
export const sharable = (files) => files.filter((f) => !PRIVATE_FILE.test(f.id));

const blobToB64 = async (blob) => toB64(await blob.arrayBuffer());

// 선택한 내용으로 "포장 전 데이터" 만들기
async function buildPayload({ tables, fileIds, includeSensitive, withMine }) {
  const out = { meta: { app: 'gildongmu', dataVersion: DATA_VERSION, createdAt: new Date().toISOString(), trip: store.trip()?.name || '' }, tables: {}, files: [], skipped: { sensitive: 0 } };
  const sensitiveFileIds = new Set();
  for (const t of tables) {
    let rows = store.all(t);
    if (t === 'vault' && !includeSensitive) {
      const kept = rows.filter((r) => !r.sensitive);
      out.skipped.sensitive = rows.length - kept.length;
      rows.filter((r) => r.sensitive && r.fileId).forEach((r) => sensitiveFileIds.add(r.fileId));
      rows = kept;
    }
    if (t === 'settings' && !withMine) rows = rows.filter((r) => !PRIVATE_ROW.test(r.key));
    out.tables[t] = rows;
  }
  for (const id of fileIds) {
    if (sensitiveFileIds.has(id) || PRIVATE_FILE.test(id)) continue;
    const f = await db.get('files', id);
    if (f) out.files.push({ id: f.id, name: f.name, type: f.type, size: f.size, data: await blobToB64(f.blob) });
  }
  return out;
}

// 암호화해서 파일 목록으로 돌려줘요. split=true 면 테이블마다 따로 파일을 만들어요.
export async function exportEncrypted(opts, password) {
  const { tables, fileIds, split } = opts;
  const stampStr = stamp();
  const packs = [];
  if (split) {
    for (const t of tables) packs.push({ label: t, payload: await buildPayload({ ...opts, tables: [t], fileIds: [] }) });
    if (fileIds.length) packs.push({ label: 'files', payload: await buildPayload({ ...opts, tables: [], fileIds }) });
  } else {
    packs.push({ label: 'all', payload: await buildPayload(opts) });
  }
  const results = [];
  for (const p of packs) {
    const env = await encryptJSON(p.payload, password);
    results.push({
      name: `gildongmu_${p.label}_${stampStr}.${FILE_EXT}.json`, // 끝의 .json 덕분에 아이폰 파일 선택창에서도 활성화돼요
      blob: new Blob([JSON.stringify(env)], { type: 'application/json' }),
      skippedSensitive: p.payload.skipped.sensitive,
    });
  }
  return results;
}

// 파일 열기 → 복호화된 내용 돌려주기 (아직 앱 데이터는 바꾸지 않아요)
export async function openPackage(file, password) {
  let env;
  try { env = JSON.parse(await file.text()); } catch { throw new Error('길동무 파일이 아니에요.'); }
  const payload = await decryptJSON(env, password);
  if (!payload?.meta || payload.meta.app !== 'gildongmu') throw new Error('길동무 파일이 아니에요.');
  if (payload.meta.dataVersion > DATA_VERSION) throw new Error('더 새로운 버전의 앱에서 만든 파일이에요. 앱을 업데이트해 주세요.');
  return payload; // dataVersion 이 낮으면 여기서 변환하면 돼요 (지금은 v1 뿐)
}

// 가져오기 적용. mode: 'replace'(교체) | 'merge'(합치기)
export async function applyPackage(payload, { tables, fileIds, mode }) {
  const summary = { added: 0, updated: 0, kept: 0, replaced: 0, files: 0 };
  // 이 기기에 파일이 있는 미션 사진·동영상은 받은 내용으로 덮어쓰지 않아요 (파일을 잃어버리지 않게)
  const local = new Set(await db.keys('files'));
  const holds = (r) => OWN_FILE.test(r.key) && [r.value?.f, ...(r.value?.items || []).map((x) => x.f)].some((f) => local.has(f));
  for (const t of tables) {
    const incoming = payload.tables[t] ?? [];
    const key = t === 'settings' ? 'key' : 'id';
    if (mode === 'replace') {
      // 이 기기에서 만든 여행 영상의 글·사진 자리는, 파일에 같은 장면이 없으면 남겨요
      const theirs = new Set(incoming.map((r) => r.key));
      const keepSeeded = t === 'settings' ? store.all('settings').filter((r) => r.key === 'seeded' || holds(r) || ((/^film(:|$)/.test(r.key) || PRIVATE_ROW.test(r.key) || OWN_FILE.test(r.key)) && !theirs.has(r.key))) : [];
      const kept = new Set(keepSeeded.map((r) => r.key));
      await db.clear(t);
      let rows = [...incoming.filter((r) => !(t === 'settings' && (r.key === 'seeded' || kept.has(r.key)))), ...keepSeeded];
      if (t === 'transports') rows = keepTickets(store.all(t), rows); // 이 기기에서 붙인 티켓은 남겨요
      await db.putMany(t, rows);
      summary.replaced += incoming.length;
    } else {
      const current = new Map(store.all(t).map((r) => [r[key], r]));
      const toPut = [];
      for (const r of incoming) {
        if (t === 'settings' && r.key === 'seeded') continue;
        const mine = current.get(r[key]);
        if (!mine) { toPut.push(r); summary.added++; }
        else if (t === 'settings' && holds(mine)) summary.kept++;
        else if ((r.updatedAt || 0) > (mine.updatedAt || 0)) { toPut.push(t === 'transports' && r.fileIds === undefined && mine.fileIds ? { ...r, fileIds: mine.fileIds } : r); summary.updated++; }
        else summary.kept++;
      }
      if (toPut.length) await db.putMany(t, toPut);
    }
  }
  for (const f of payload.files ?? []) {
    if (!fileIds.includes(f.id)) continue;
    await db.put('files', { id: f.id, name: f.name, type: f.type, size: f.size, blob: new Blob([fromB64(f.data)], { type: f.type }), updatedAt: Date.now() });
    summary.files++;
  }
  await store.reload();
  if (!store.setting('seeded')) await store.setSetting('seeded', 1);
  return summary;
}

export { TABLE_LABELS };
