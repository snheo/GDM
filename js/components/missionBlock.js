// 미션: 찍을 사진·동영상의 목록. 미션 화면과 홈·일정의 "오늘의 미션" 창이 함께 써요.
// 목록은 데이터(설정 'reel' 의 shots)에 있고 앱 코드에는 없어요. 데이터가 없는 기기에는 아무것도 안 나와요.
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';
import { keepFile, addMedia, dropMedia, mediaOf, missionsOf, toggleMission } from '../lib/missions.js';
import { extraOpen } from '../lib/extra.js';
import { buildScenes } from '../film/project.js';
import { putFiles, tellResult } from './filmEditor.js';
import { fileIds, outline, ownOf, reel, saveOwn } from '../reel/project.js';

export const missionItems = () => (reel()?.shots || []).filter((x) => x.after !== 'extra' || extraOpen());
const filmPick = (key) => { const [id, n] = key.split('#'); return store.setting(`film:${id}`)?.p?.[n]; };

// 영상에는 안 쓰는 미션 칸(it.quest)은 그 미션에 바로 저장해요
function questOf(id) {
  for (const d of store.trip().days) { const m = missionsOf(d).find((x) => x.mid === id); if (m) return { day: d, m }; }
  return null;
}

// 칸마다 지금 들어 있는 파일 { f, v, mine }. 없으면 null. mine 이면 여기서 뺄 수 있어요 (미션에서 온 것은 미션에서)
export function filled(have) {
  const movie = new Map(reel() ? outline(have).flatMap((a) => a.scenes.flatMap((s) => s.shots)).map((q) => [q.id, q]) : []);
  return (it) => {
    if (it.quest) { const x = mediaOf(it.quest).find((i) => have.has(i.f)); return x ? { f: x.f, v: x.v, n: x.n, mine: true } : null; }
    const p = it.film && filmPick(it.film);
    if (p?.f && have.has(p.f)) return { f: p.f, v: p.v, mine: true };
    const q = it.movie && movie.get(it.movie), m = q?.m;
    // from: 예전 미션 화면에서 올려 둔 것이면 뺄 때 그 미션에서 지워요
    return m ? { f: m.f, v: m.v, from: ownOf(it.movie).f === m.f ? null : q.from?.split('#')[0] } : null;
  };
}

const input = (it) => `<input type="file" accept="${it.video ? 'video/*' : 'image/*'}" data-change="put" data-id="${esc(it.id)}">`;
const tags = (it) => [it.video ? '동영상' : '사진', it.dir === '아무거나' ? '가로·세로 무관' : it.dir]
  .map((t) => `<span class="tag${t === '동영상' ? ' info' : ''}">${esc(t)}</span>`).join('');

export async function row(it, x, urls) {
  const file = x && await db.get('files', x.f);
  let cell;
  if (file) {
    const u = URL.createObjectURL(file.blob); urls.push(u);
    cell = `<button class="mshot" data-action="look" data-id="${esc(it.id)}" aria-label="${esc(it.label)} 보기">${x.v ? `<video src="${u}#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video><i>${ic('play', 'sm')}</i>` : `<img src="${u}" alt="">`}</button>`;
  } else cell = `<label class="mshot add">${ic(it.video ? 'film' : 'camera', 'sm')}<span>넣기</span>${input(it)}</label>`;
  return `<div class="srow ${file ? 'done' : ''}">${cell}<div class="grow"><b class="small">${file ? ic('tick', 'sm') : ''}${esc(it.label)}</b><div class="tiny muted">${esc(it.how)}</div><div class="tagrow">${tags(it)}</div></div></div>`;
}

export async function put(el) {
  const it = missionItems().find((x) => x.id === el.dataset.id), file = el.files[0];
  if (!file) return false;
  if (!file.type.startsWith(it.video ? 'video/' : 'image/')) { toast(it.video ? '동영상을 골라 주세요' : '사진을 골라 주세요'); return false; }
  el.disabled = true; el.closest('label')?.classList.add('busy');
  let ok = false;
  try {
    if (it.quest) {
      const q = questOf(it.quest);
      if (!q) throw new Error('연결할 미션이 없어요');
      await addMedia(q.day.n, q.m, [file], filled(await fileIds())(it)?.n);
      toast('넣었어요'); ok = true;
    } else if (it.film) {
      const [id, n] = it.film.split('#'), scene = store.setting('film') && buildScenes(await fileIds()).find((s) => s.id === id);
      if (!scene) throw new Error('영상 구성이 없어요. 데이터 관리에서 가져와 주세요');
      const res = await putFiles([file], [{ scene, n: Number(n) }]);
      tellResult(res); ok = res.ok > 0;
      const own = it.movie ? ownOf(it.movie) : {}; // 새로 넣은 것이 양쪽에 쓰이게 예전 것은 비워요
      if (ok && own.f) { await saveOwn(it.movie, {}); await db.delete('files', own.f); }
    } else {
      const old = ownOf(it.movie), kept = await keepFile(file, it.movie, 'rl');
      await saveOwn(it.movie, kept);
      if (old.f) await db.delete('files', old.f);
      toast('넣었어요'); ok = true;
    }
  } catch (err) { console.error(err); toast(err.message); }
  return ok;
}

export async function drop(it) {
  if (it.quest) {
    const x = filled(await fileIds())(it), q = questOf(it.quest);
    if (x) await dropMedia(it.quest, x.f);
    if (q?.m.done && !mediaOf(it.quest).length) await toggleMission(q.day.n, q.m.key);
    return;
  }
  const p = it.film && filmPick(it.film);
  if (p?.f) {
    const [id, n] = it.film.split('#'), edit = store.setting(`film:${id}`), rest = { ...edit.p };
    delete rest[n];
    await store.setSetting(`film:${id}`, { ...edit, p: rest });
    await db.delete('files', p.f);
  }
  const own = it.movie ? ownOf(it.movie) : {};
  if (own.f) { await saveOwn(it.movie, {}); await db.delete('files', own.f); }
  const left = filled(await fileIds())(it);
  if (!p?.f && !own.f && left?.from) await dropMedia(left.from, left.f);
}

// 눌러서 크게 보는 내용: 바꾸거나 뺄 수 있어요
export const viewHTML = (it, x, url) => `<div class="stack" style="gap:10px">${x.v ? `<video class="mbig" src="${url}" controls playsinline></video>` : `<img class="mbig" src="${url}" alt="">`}
  <div class="row" style="gap:8px"><label class="btn sm line" style="cursor:pointer">${ic('camera', 'sm')}바꾸기<input type="file" accept="${it.video ? 'video/*' : 'image/*'}" hidden data-change="put" data-id="${esc(it.id)}"></label>
  <button class="btn sm danger" data-action="drop" data-id="${esc(it.id)}">${ic('trash', 'sm')}빼기</button></div></div>`;

// ───── 홈·일정의 "오늘의 미션" ─────
const itemsOfDay = (day) => missionItems().filter((x) => x.date === `${Number(day.date.slice(5, 7))}/${Number(day.date.slice(8))}`);
const squares = (list, get) => `<span class="msq" aria-hidden="true">${list.map((x) => `<i class="${get(x) ? 'on' : ''}"></i>`).join('')}</span>`;
const count = (list, get) => `<span class="tiny muted num">${list.filter(get).length}/${list.length}</span>`;

// 네모칸 한 줄. 누르면 그날 찍을 것이 창으로 떠요
export async function missionBlock(day) {
  const list = itemsOfDay(day);
  if (!list.length) return '';
  const get = filled(await fileIds());
  return `<div class="mission"><button class="mhead" data-action="mission-open" data-day="${day.n}" aria-haspopup="dialog">
    <b>오늘의 미션</b>${squares(list, get)}${count(list, get)}${ic('chev', 'sm')}</button></div>`;
}

let urls = []; // 창에 보여 주는 사진·동영상 주소. 다시 그릴 때 비워요
const free = (list) => list.forEach((u) => URL.revokeObjectURL(u));

function openDay(dayNo) {
  const day = store.trip().days.find((d) => d.n === dayNo);
  const body = () => document.getElementById('mbody');
  const find = (id) => itemsOfDay(day).find((x) => x.id === id);
  let turn = 0;
  const paint = async () => {
    const my = ++turn, list = itemsOfDay(day), get = filled(await fileIds()), next = [];
    const places = await Promise.all([...new Set(list.map((x) => x.place))].map(async (p) => {
      const of = list.filter((x) => x.place === p);
      return `<div class="row sp" style="margin-top:14px"><b class="small">${esc(p)}</b>${count(of, get)}</div>${(await Promise.all(of.map((it) => row(it, get(it), next)))).join('')}`;
    }));
    if (my !== turn || !body()) { free(next); return; }
    body().innerHTML = `<div class="mhead">${squares(list, get)}${count(list, get)}</div>
      ${list.some((x) => x.video) ? '<div class="tiny muted">동영상은 휴대폰을 가로로 눕혀 10초 넘게 찍어 주세요.</div>' : ''}${places.join('')}`;
    free(urls); urls = next;
  };
  const refresh = () => { nav.rerender(); return paint(); }; // 창과 뒤 화면의 네모칸을 같이 바꿔요

  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">오늘의 미션 · ${md(day.date)}(${dow(day.date)})</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div id="mbody"></div>`, {
    mount: paint,
    actions: {
      async look(el) {
        const it = find(el.dataset.id), x = filled(await fileIds())(it), f = x && await db.get('files', x.f);
        if (!f) return;
        const u = URL.createObjectURL(f.blob); urls.push(u);
        body().innerHTML = `<div class="stack" style="gap:10px"><button class="btn sm line" style="align-self:flex-start" data-action="list">${ic('back', 'sm')}미션 목록</button><b class="small">${esc(it.label)}</b>${viewHTML(it, x, u)}</div>`;
      },
      list: paint,
      async drop(el) { await drop(find(el.dataset.id)); toast('뺐어요'); refresh(); },
    },
    changes: { async put(el) { await put(el); refresh(); } },
  });
}

export const missionActions = {
  'mission-open'(el) { openDay(Number(el.dataset.day)); },
};
