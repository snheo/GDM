// "오늘의 미션" 한 줄. 네모칸(해내면 초록)만 보이고, 누르면 상세 미션이 창(하단 시트)으로 떠요.
// 쓰는 화면은 actions 에 ...missionActions 를 넣으면 창이 열려요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';
import { MISSION_TYPES, missionsOf, toggleMission, removeMission } from '../lib/missions.js';

const squares = (list) => `<span class="msq" aria-hidden="true">${list.map((m) => `<i class="${m.done ? 'on' : ''}"></i>`).join('')}</span>`;
const count = (list) => `<span class="tiny muted num">${list.filter((m) => m.done).length}/${list.length}</span>`;

// editable: 직접 추가한 미션을 창에서 지울 수 있어요 (미션 화면)
export function missionBlock(day, { title = '오늘의 미션', editable = false } = {}) {
  const list = missionsOf(day);
  if (!list.length && !editable) return '';
  return `<div class="mission"><button class="mhead" data-action="mission-open" data-day="${day.n}" data-title="${title}" ${editable ? 'data-edit="1"' : ''} aria-haspopup="dialog">
    <b>${title}</b>${squares(list)}${count(list)}${ic('chev', 'sm')}</button></div>`;
}

function openMissions(dayNo, title, editable) {
  const day = () => store.trip().days.find((d) => d.n === dayNo);
  const body = () => {
    const list = missionsOf(day());
    if (!list.length) return '<div class="small muted">아직 미션이 없어요.</div>';
    return `<div class="mhead">${squares(list)}${count(list)}</div>
      <div class="mlist">${list.map((m) => `<div class="row" style="gap:4px">
        <button class="ck grow" role="checkbox" aria-checked="${m.done}" data-action="mission" data-key="${esc(m.key)}"><span class="box">${ic('tick', 'sm')}</span><span class="grow"><span class="tx">${esc(m.text)}</span><span class="mtype">${ic(MISSION_TYPES[m.type][0], 'sm')}${MISSION_TYPES[m.type][1]}</span></span></button>
        ${editable && m.type === 'extra' ? `<button class="xbtn" data-action="remove" data-text="${esc(m.text)}" aria-label="삭제">${ic('x', 'sm')}</button>` : ''}</div>`).join('')}</div>`;
  };
  const paint = () => { document.getElementById('mbody').innerHTML = body(); };
  const refresh = () => { paint(); nav.rerender(); }; // 창과 뒤 화면의 네모칸을 같이 바꿔요

  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${esc(title)} · ${md(day().date)}(${dow(day().date)})</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div id="mbody"></div>`, {
    mount: paint,
    actions: {
      async mission(el) { await toggleMission(dayNo, el.dataset.key); refresh(); },
      async remove(el) { await removeMission(dayNo, el.dataset.text); toast('삭제했어요'); refresh(); },
    },
  });
}

export const missionActions = {
  'mission-open'(el) { openMissions(Number(el.dataset.day), el.dataset.title, !!el.dataset.edit); },
};
