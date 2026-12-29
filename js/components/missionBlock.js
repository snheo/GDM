// "오늘의 미션" 한 줄. 네모칸(해내면 초록)만 보이고, 누르면 상세 미션이 창(하단 시트)으로 떠요.
// 창에서는 미션마다 사진·동영상을 넣을 수 있어요. 쓰는 화면은 actions 에 ...missionActions 를 넣으면 창이 열려요.
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';
import { MISSION_TYPES, missionsOf, toggleMission, removeMission, mediaOf, slotsOf, addMedia, dropMedia } from '../lib/missions.js';

const squares = (list) => `<span class="msq" aria-hidden="true">${list.map((m) => `<i class="${m.done ? 'on' : ''}"></i>`).join('')}</span>`;
const count = (list) => `<span class="tiny muted num">${list.filter((m) => m.done).length}/${list.length}</span>`;

// editable: 직접 추가한 미션을 창에서 지울 수 있어요 (미션 화면)
export function missionBlock(day, { title = '오늘의 미션', editable = false } = {}) {
  const list = missionsOf(day);
  if (!list.length && !editable) return '';
  return `<div class="mission"><button class="mhead" data-action="mission-open" data-day="${day.n}" data-title="${title}" ${editable ? 'data-edit="1"' : ''} aria-haspopup="dialog">
    <b>${title}</b>${squares(list)}${count(list)}${ic('chev', 'sm')}</button></div>`;
}

let urls = []; // 창에 보여 주는 사진·동영상 주소. 다시 그릴 때 비워요
const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
const urlOf = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

// 미션에 붙은 사진·동영상 칸들. 이 기기에 파일이 없으면 빈 자리로 보여요
async function shotsHTML(m) {
  const slots = slotsOf(m), items = mediaOf(m.mid), files = new Map();
  for (const x of items) { const f = await db.get('files', x.f); if (f) files.set(x.f, f); }
  const accept = m.type === 'video' ? 'video/*' : m.type === 'extra' ? 'image/*,video/*' : 'image/*';
  const add = (label, n) => `<label class="mshot add" title="${esc(label)}">${ic(m.type === 'video' ? 'film' : 'camera', 'sm')}<span>${esc(label)}</span><input type="file" accept="${accept}" ${n === undefined ? 'multiple' : ''} data-change="put" data-key="${esc(m.key)}" ${n === undefined ? '' : `data-n="${n}"`}></label>`;
  const has = (x, label) => { const f = files.get(x.f), u = urlOf(f.blob); return `<button class="mshot" data-action="look" data-key="${esc(m.key)}" data-f="${x.f}" aria-label="${esc(label || m.text)} 보기">${x.v ? `<video src="${u}#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video><i>${ic('play', 'sm')}</i>` : `<img src="${u}" alt="">`}${label ? `<span>${esc(label)}</span>` : ''}</button>`; };
  const cells = slots ? slots.map((label, n) => { const x = items.find((i) => i.n === n && files.has(i.f)); return x ? has(x, label) : add(label || '영상 넣기', n); })
    : [...items.filter((x) => files.has(x.f)).map((x) => has(x)), add('사진 넣기')];
  return `<div class="mshots">${cells.join('')}</div>`;
}

function openMissions(dayNo, title, editable) {
  const day = () => store.trip().days.find((d) => d.n === dayNo);
  const find = (key) => missionsOf(day()).find((m) => m.key === key);
  const box = () => document.getElementById('mbody');
  let turn = 0;
  const paint = async () => {
    const my = ++turn, list = missionsOf(day()), old = urls;
    urls = [];
    const shots = await Promise.all(list.map(shotsHTML));
    if (my !== turn || !box()) { freeUrls(); urls = old; return; }
    box().innerHTML = !list.length ? '<div class="small muted">아직 미션이 없어요.</div>' : `<div class="mhead">${squares(list)}${count(list)}</div>
      ${list.some((m) => m.type === 'video') ? '<div class="tiny muted">영상은 휴대폰을 가로로 눕혀 10초 넘게 찍어 주세요.</div>' : ''}
      <div class="mlist">${list.map((m, i) => `<div class="mrow"><div class="row" style="gap:4px">
        <button class="ck grow" role="checkbox" aria-checked="${m.done}" data-action="mission" data-key="${esc(m.key)}"><span class="box">${ic('tick', 'sm')}</span><span class="grow"><span class="tx">${esc(m.text)}</span><span class="mtype ${m.type}">${ic(MISSION_TYPES[m.type][0], 'sm')}${MISSION_TYPES[m.type][1]}</span></span></button>
        ${editable && m.type === 'extra' ? `<button class="xbtn" data-action="remove" data-text="${esc(m.text)}" aria-label="삭제">${ic('x', 'sm')}</button>` : ''}</div>${shots[i]}</div>`).join('')}</div>`;
    old.forEach((u) => URL.revokeObjectURL(u));
  };
  const refresh = () => { nav.rerender(); return paint(); }; // 창과 뒤 화면의 네모칸을 같이 바꿔요

  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${esc(title)} · ${md(day().date)}(${dow(day().date)})</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div id="mbody"></div>`, {
    mount: paint,
    actions: {
      async mission(el) { await toggleMission(dayNo, el.dataset.key); refresh(); },
      async remove(el) { await removeMission(dayNo, el.dataset.text); toast('삭제했어요'); refresh(); },
      async look(el) { // 크게 보기: 바꾸거나 뺄 수 있어요
        const m = find(el.dataset.key), x = mediaOf(m.mid).find((i) => i.f === el.dataset.f), f = await db.get('files', x.f), u = urlOf(f.blob);
        box().innerHTML = `<div class="stack" style="gap:10px"><button class="btn sm line" style="align-self:flex-start" data-action="list">${ic('back', 'sm')}미션 목록</button><b class="small">${esc(m.text)}</b>
          ${x.v ? `<video class="mbig" src="${u}" controls playsinline></video>` : `<img class="mbig" src="${u}" alt="">`}
          <div class="row" style="gap:8px"><label class="btn sm line" style="cursor:pointer">${ic('camera', 'sm')}바꾸기<input type="file" accept="${x.v ? 'video/*' : 'image/*'}" hidden data-change="put" data-key="${esc(m.key)}" data-n="${x.n}"></label><button class="btn sm danger" data-action="drop" data-key="${esc(m.key)}" data-f="${x.f}">${ic('trash', 'sm')}빼기</button></div></div>`;
      },
      list: paint,
      async drop(el) { await dropMedia(find(el.dataset.key).mid, el.dataset.f); toast('뺐어요'); refresh(); },
    },
    changes: {
      async put(el) {
        const files = [...el.files], label = el.closest('label');
        if (!files.length) return;
        el.disabled = true; label.classList.add('busy');
        try { await addMedia(dayNo, find(el.dataset.key), files, el.dataset.n === undefined ? undefined : Number(el.dataset.n)); toast(files.length > 1 ? `${files.length}개를 넣었어요` : '넣었어요'); } catch (err) { console.error(err); toast(err.message); }
        refresh();
      },
    },
  });
}

export const missionActions = {
  'mission-open'(el) { openMissions(Number(el.dataset.day), el.dataset.title, !!el.dataset.edit); },
};
