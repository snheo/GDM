// 날짜별 미션. 일정 데이터의 day.quests(영상·사진·기념)를 쓰고, 미션 화면에서 직접 추가한 것(day.missions)을 더해요.
// quests 가 없는 예전 데이터는 "오늘의 사진"·"기념" 글을 ' · ' 로 나눠 하나씩 미션으로 만들어요.
// 했는지는 day.missionDone 에, 올린 사진·동영상은 설정 'quest:미션이름' 에 저장해요.
import { store } from '../store.js';
import { db } from '../db.js';
import { shrinkImage, VIDEO_MAX } from './image.js';
import { uid } from '../utils.js';

export const MISSION_TYPES = { video: ['film', '영상'], photo: ['camera', '사진'], celebrate: ['heart', '기념'], extra: ['flag', '미션'] };
const split = (text) => String(text || '').split(' · ').map((x) => x.trim()).filter(Boolean);

export function missionsOf(day) {
  const done = day.missionDone || {};
  const rows = day.quests ? day.quests.map((q) => ({ key: `q:${q.id}`, mid: q.id, type: q.type, text: q.text, parts: q.parts, old: false })) : [
    ...split(day.photo).map((text) => ({ type: 'photo', text, old: day.photoDone })),
    ...split(day.celebrate).map((text) => ({ type: 'celebrate', text, old: day.celebrateDone })),
  ];
  rows.push(...(day.missions || []).map((text) => ({ type: 'extra', text, old: false })));
  // done 값이 아직 없으면 예전의 "사진 했음 / 기념 했음" 표시를 따라요
  return rows.map(({ old, ...m }) => { const key = m.key || `${m.type}:${m.text}`; return { ...m, key, mid: m.mid || `${day.n}:${key}`, done: done[key] ?? !!old }; });
}

async function change(dayNo, fn) {
  const trip = store.trip(), day = trip.days.find((d) => d.n === dayNo);
  if (!day) return;
  // 먼저 지금 상태를 모두 적어 둬야, 하나를 풀 때 다른 것이 같이 풀리지 않아요
  day.missionDone = Object.fromEntries(missionsOf(day).map((m) => [m.key, m.done]));
  fn(day);
  const list = missionsOf(day);
  const all = (type) => { const of = list.filter((m) => m.type === type); return of.length > 0 && of.every((m) => m.done); };
  day.photoDone = all('photo'); day.celebrateDone = all('celebrate');
  await store.save('trips', trip);
}

export const toggleMission = (dayNo, key) => change(dayNo, (day) => { day.missionDone[key] = !day.missionDone[key]; });
export const addMission = (dayNo, text) => change(dayNo, (day) => { if (!(day.missions || []).includes(text)) day.missions = [...(day.missions || []), text]; });
export async function removeMission(dayNo, text) {
  const key = 'extra:' + text, mid = `${dayNo}:${key}`;
  for (const m of mediaOf(mid)) await db.delete('files', m.f);
  if (mediaOf(mid).length) await store.remove('settings', QUEST + mid);
  await change(dayNo, (day) => { day.missions = (day.missions || []).filter((x) => x !== text); delete day.missionDone[key]; });
}

// ───── 미션에 올린 사진·동영상 ─────
// { f: 파일 id, v: 동영상인지, d: 동영상 길이(초), n: 몇 번째 자리인지 }
export const QUEST = 'quest:';
export const mediaOf = (mid) => store.setting(QUEST + mid)?.items || [];
export const slotsOf = (m) => (m.type === 'video' ? m.parts || [''] : null); // 영상 미션은 자리가 정해져 있고, 나머지는 여러 장 올릴 수 있어요

// 동영상 길이(초). 알 수 없으면 0
export function videoLength(blob) {
  return new Promise((resolve) => {
    const v = document.createElement('video'), url = URL.createObjectURL(blob);
    const end = (d) => { clearTimeout(t); v.removeAttribute('src'); v.load(); URL.revokeObjectURL(url); resolve(d); }, t = setTimeout(() => end(0), 8000);
    const read = () => { if (Number.isFinite(v.duration)) end(v.duration); else { v.ondurationchange = () => { if (Number.isFinite(v.duration)) end(v.duration); }; v.currentTime = 1e7; } };
    v.preload = 'metadata'; v.muted = true; v.onloadedmetadata = read; v.onerror = () => end(-1); v.src = url;
  });
}

// 파일 하나를 저장하고 { f, v, d } 를 돌려줘요. 넣을 수 없으면 까닭을 알려요
export async function keepFile(file, name, prefix = 'ms') {
  const video = file.type.startsWith('video/');
  if (!video && !file.type.startsWith('image/')) throw new Error('사진이나 동영상 파일을 골라 주세요');
  if (video && file.size > VIDEO_MAX) throw new Error('동영상은 100MB까지 넣을 수 있어요. 짧게 자르거나 화질을 낮춰 주세요');
  let blob = file, d = 0;
  if (video) { d = await videoLength(file); if (d < 0) throw new Error('이 동영상은 읽을 수 없어요'); } else { try { blob = await shrinkImage(file); } catch { throw new Error('이 사진은 읽을 수 없어요'); } }
  const id = `${prefix}-${uid()}`, ext = video ? (file.name.split('.').pop() || 'mp4') : 'jpg';
  try { await db.put('files', { id, name: `${name}.${ext}`, type: blob.type || file.type, size: blob.size, blob, updatedAt: Date.now() }); } catch { throw new Error('저장하지 못했어요. 저장 공간을 확인해 주세요'); }
  navigator.storage?.persist?.().catch(() => {}); // 공간이 모자랄 때 브라우저가 마음대로 지우지 않게 부탁해요
  return { f: id, v: video, d };
}

// 미션에 넣기. n 을 주면 그 자리를 바꾸고, 안 주면 뒤에 더해요. 넣으면 '했음'이 돼요
export async function addMedia(dayNo, m, files, n) {
  const day = store.trip().days.find((d) => d.n === dayNo);
  for (const file of files) {
    const kept = await keepFile(file, `미션 ${day.date.slice(5)} ${m.text.replace(/[\\/:*?"<>|]/g, '').slice(0, 24)}`);
    const items = mediaOf(m.mid), old = n === undefined ? null : items.find((x) => x.n === n);
    const at = n ?? Math.max(-1, ...items.map((x) => x.n)) + 1;
    await store.setSetting(QUEST + m.mid, { items: [...items.filter((x) => x !== old), { ...kept, n: at }].sort((a, b) => a.n - b.n) });
    if (old) await db.delete('files', old.f);
  }
  if (files.length && !m.done) await toggleMission(dayNo, m.key);
}
export async function dropMedia(mid, f) {
  await store.setSetting(QUEST + mid, { items: mediaOf(mid).filter((x) => x.f !== f) });
  await db.delete('files', f);
}
