// 구성표(설정 'reel')에 미션에서 찍은 사진·동영상과 내가 쓴 글을 합쳐서 장면 시간표를 만들어요.
// 구성표는 앱에 들어 있지 않고 데이터로만 전해져요. 없으면 이 기능은 어디에도 보이지 않아요.
import { store } from '../store.js';
import { db } from '../db.js';
import { mediaOf, missionsOf, QUEST } from '../lib/missions.js';

export const reel = () => store.setting('reel');
export const SONG = 'rl-song';
const get = (k) => store.setting(`reel:${k}`) || {};
export const textOf = (id) => get(`t:${id}`), ownOf = (id) => get(`s:${id}`), cutOf = (id) => get(`c:${id}`);
export const saveText = (id, v) => store.setSetting(`reel:t:${id}`, v);
export const saveOwn = (id, v) => store.setSetting(`reel:s:${id}`, v);
export const saveCut = (id, v) => store.setSetting(`reel:c:${id}`, v);
export const fileIds = async () => new Set(await db.keys('files'));

const TALK = new Set(['line', 'pair', 'cameo', 'voice']);
const MAX = 20; // 말하는 영상 하나는 20초까지

// 여행 영상의 한 칸('장면#번호')에 올린 파일
const filmPick = (key) => { const [id, n] = key.split('#'); return store.setting(`film:${id}`)?.p?.[n]; };

// 자리에 들어갈 파일: 내가 직접 넣은 것 → 함께 쓰는 여행 영상 칸 → 미션에서 찍은 것 순서로 찾아요
function sourceOf(q, have) {
  const fits = (v) => v?.f && have.has(v.f) && !!v.v === !!q.v;
  let x = ownOf(q.id);
  if (!fits(x) && q.film) x = filmPick(q.film);
  if (!fits(x) && q.from) { const [mid, n] = q.from.split('#'); x = mediaOf(mid).find((i) => i.n === Number(n)); }
  if (!fits(x)) return null;
  const c = cutOf(q.id), cut = c.f === x.f ? c : {}; // 파일을 바꾸면 예전에 고른 구간은 버려요
  return { f: x.f, v: x.v, d: x.d || 0, s: cut.s || 0, len: cut.len || 0 };
}

// 사진·기념 미션과 촬영 목록에 올린 사진 (많으면 고르게 35장)
export function missionPhotos(have) {
  const quests = (store.trip()?.days || []).flatMap(missionsOf).filter((m) => m.type !== 'video').flatMap((m) => mediaOf(m.mid));
  const shot = (reel()?.shots || []).filter((s) => s.film && !s.video).map((s) => filmPick(s.film)).filter(Boolean);
  const all = [...new Set([...quests, ...shot].filter((x) => !x.v && have.has(x.f)).map((x) => x.f))];
  return all.length <= 35 ? all : Array.from({ length: 35 }, (_, i) => all[Math.floor(i * all.length / 35)]);
}

// 모든 자리와 상태 (목록 화면용). 빠진 장면도 들어 있어요
export function outline(have) {
  return reel().acts.map((act, i) => ({ ...act, i, scenes: act.scenes.map((b, j) => ({ ...b, ...textOf(b.id), act, no: `${i + 1}-${j + 1}`, shots: b.shots.map((q) => ({ ...q, m: q.many ? null : sourceOf(q, have) })) })) }));
}

// all: 빈 자리를 임시 그림으로 채운 전체 틀. 아니면 찍은 것만으로 만들고, 비어 있는 장면은 빼요.
export function buildShow(have, { all = false, later = false } = {}) {
  const pics = missionPhotos(have), acts = outline(have).filter((a) => later || !a.later);
  const shots = acts.flatMap((a) => a.scenes.flatMap((s) => s.shots)), byId = new Map(shots.map((q) => [q.id, q]));
  const clips = shots.filter((q) => q.v && q.m), borrow = (a) => { const near = a.scenes.flatMap((s) => s.shots).filter((q) => q.v && q.m); return (near.find((q) => !q.mic) || near[0] || clips.find((q) => !q.mic) || clips[0])?.m || null; };
  const scenes = [];
  for (const act of acts) {
    const list = [];
    for (const b of act.scenes) {
      const s = { ...b, shots: b.shots.map((q) => ({ ...q, temp: all && !q.m && !(q.many && pics.length) })) };
      const [a, c] = s.shots;
      if (s.shots.some((q) => q.many)) s.pics = pics;
      if (s.type === 'word' && !s.text && s.game) s.text = store.setting('extraGame')?.word || '';
      if (!all) {
        if (s.type === 'word' && !s.text) continue;
        if ((s.type === 'thennow' && !(a.m && c.m)) || (['line', 'wide', 'voice', 'award'].includes(s.type) || s.strict) && !a.m) continue;
        if (s.type === 'montage' || s.type === 'cameo') {
          const one = s.sec / s.shots.length;
          s.shots.forEach((q, i) => { q.name = s[`n${i}`]; }); s.shots = s.shots.filter((q) => q.m); s.sec = one * s.shots.length;
          if (!s.shots.length) continue;
        }
        if (s.type === 'pair' && !(a.m && c.m)) { // 한 명만 찍었으면 질문과 그 대답만
          if (!a.m && !c.m) continue;
          Object.assign(s, { type: 'line', kind: 'pair', q: s.title, a: a.m ? s.a : s.b, shots: [a.m ? a : c], sec: (s.sec - 2) / 2 });
        }
        s.shots.forEach((q) => { if (!q.m && q.v) q.m = borrow(act); }); // 배경으로 쓰는 자리는 다른 영상을 빌려 와요
      }
      if (s.type === 'word' && !s.text) s.text = '○○';
      // 말하는 장면은 찍은 길이에 맞춰 조금 늘어나거나 줄어들어요
      const parts = s.shots.length, room = s.type === 'pair' ? s.sec - 2 : s.sec;
      s.shots.forEach((q, i) => {
        q.name ??= s[`n${i}`]; q.base = room / parts; q.sec = q.base;
        if (!q.m) return;
        const left = q.m.d ? Math.max(1, q.m.d - q.m.s) : Infinity;
        if (TALK.has(s.type)) q.sec = q.m.len ? Math.min(q.m.len, left, MAX) : Math.min(left, q.base + 3);
        else if (s.type === 'wide') q.sec = Math.min(q.base, Math.max(2.5, left));
      });
      if (parts && (TALK.has(s.type) || s.type === 'wide')) s.sec = s.shots.reduce((n, q) => n + q.sec, 0) + (s.type === 'pair' ? 2 : 0);
      if (s.type === 'line' || s.type === 'voice') s.lines = [...(s.q ? [[0.3, s.q]] : []), [s.q ? Math.min(3, s.sec * 0.45) : 0.4, s.a || (all && !a.m ? '(대답 자막)' : s.q ? '' : '')]];
      if (s.type === 'pair') s.lines = [s.a || (all ? '(내 대답)' : ''), s.b || (all ? '(상대 대답)' : '')];
      if (s.type === 'cameo') s.names = s.shots.map((q) => q.name || '');
      if (s.type === 'voice') s.again = (s.reuse || []).map((id) => byId.get(id)).filter((q) => q && (q.m || all)).map((q) => ({ ...q, mic: false, temp: !q.m }));
      list.push(s);
    }
    if (!all && list.every((s) => s.type === 'act')) continue; // 막 제목만 남은 막은 빼요
    list.forEach((s, j) => Object.assign(s, { first: !j, last: j === list.length - 1 }));
    scenes.push(...list);
  }
  let T = 0;
  scenes.forEach((s, idx) => { s.idx = idx; s.i = s.act.i; s.t0 = T; T += s.sec; s.t1 = T; });
  return { scenes, end: T };
}

// 채운 영상 자리 수. 미션에서 오는 것과 내가 직접 넣는 것을 따로 세요
export function counts(have, later) {
  const c = { from: [0, 0], own: [0, 0] };
  for (const a of outline(have)) if (later || !a.later) for (const s of a.scenes) for (const q of s.shots) if (!q.many) { const k = c[q.from ? 'from' : 'own']; k[1]++; if (q.m) k[0]++; }
  return c;
}
export const isMine = (key) => /^reel(:|$)/.test(key); // 내보낼 때 빼는 설정
export { QUEST };
