// 일정 타임라인
// - 날짜는 지역별로 묶어서 보여줘요 (제목줄의 지역 드롭다운 → 그 지역의 날짜).
// - 카드 하나가 일정 하나예요. 위에서 아래로 "등록한 순서"대로 이어져요. (시간 순서가 아니에요)
// - 시간은 선택이에요. 적으면 왼쪽에 보여줄 뿐, 순서를 정하지는 않아요.
// - 카드 오른쪽 손잡이를 끌어서(드래그앤드롭) 순서를 바꿔요. 위/아래 버튼은 일정 수정 창에도 있어요.
// - 동그라미를 누르면 "다녀왔어요" 체크, 카드를 누르면 수정.
// - 날짜마다 "오늘의 사진"과 "기념" 항목이 있고, 해냈으면 체크해요.
// - 지도 연동 보기에서는 지도 화면과 같은 이동 애니메이션을 재생할 수 있어요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { KIND_ICON, RES, tripPhase } from '../config.js';
import { dayPlans, mapPoints, toggleDone, reorderDay, nowPlanId, statusOf } from '../lib/plans.js';
import { makeSortable } from '../lib/sortable.js';
import { keepChipPosition } from '../lib/chipbar.js';
import { regionDays, pickRegion } from '../components/regionDays.js';
import { mapSVG } from '../map/mapview.js';
import { canUseGmaps, showMap } from '../map/gmap.js';
import { mapKeyNote, openMapKey } from '../components/mapKey.js';
import { createSimulator, simControls } from '../map/simulation.js';
import { navButtons } from '../lib/links.js';
import { header } from '../components/header.js';
import { openPlanSheet } from '../components/planSheet.js';
import { ui, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';

const sim = createSimulator();
const RES_CLASS = { done: 'ok', need: 'bad', rec: 'warn', check: 'info' };
const resLabel = (k) => RES.find((r) => r.key === k)?.label || '';

export default {
  id: 'timeline', tab: 'timeline',

  async render() {
    const trip = store.trip(), d = ui.day, info = trip.days.find((x) => x.n === d) || trip.days[0], list = dayPlans(info.n);
    const phase = tripPhase(trip);
    const nowId = phase.dayNo === info.n ? nowPlanId(info.n) : null;
    const pts = mapPoints(info.n);
    const google = canUseGmaps() && pts.every((p) => p.lat != null);
    const doneN = list.filter((p) => p.done).length;
    const selPlan = list.find((p) => p.id === ui.sel);
    const hasTemp = info.lo != null && info.hi != null;
    const region = regionDays(trip, info.n, { chipsId: 'tl-days' });

    return `${header('일정 타임라인', { back: null, right: `${region.select}<button class="act" data-action="add">${ic('plus', 'sm')}추가</button>` })}<div class="stack">
      ${region.chips}

      <section class="card dayhead"><div class="row sp"><div class="grow"><div class="tiny muted">Day ${info.n} · ${esc(info.city)} · ${md(info.date)}(${dow(info.date)})</div><b style="font-size:17px">${esc(info.title)}</b>
          <div class="tiny muted" style="margin-top:2px">${list.length}곳 · ${doneN}곳 다녀옴</div></div>
        ${hasTemp ? `<div style="text-align:right"><div class="row" style="gap:6px;justify-content:flex-end">${ic(info.wx)}<span class="num small">${info.lo}° / ${info.hi}°</span></div><div class="tiny muted">예상(과거 평균)</div></div>` : ''}</div>
        ${info.note ? `<div class="small" style="margin-top:8px;color:var(--ink2)">${esc(info.note)}</div>` : ''}
        ${info.photo || info.celebrate ? '<hr class="dash">' : ''}
        ${info.photo ? `<button class="goal ${info.photoDone ? 'done' : ''}" data-action="goal" data-kind="photo" aria-pressed="${!!info.photoDone}"><span class="gbox">${ic('tick', 'sm')}</span><span class="gtx"><span class="glabel">${ic('camera', 'sm')} 오늘의 사진</span>${esc(info.photo)}</span></button>` : ''}
        ${info.celebrate ? `<button class="goal ${info.celebrateDone ? 'done' : ''}" data-action="goal" data-kind="celebrate" aria-pressed="${!!info.celebrateDone}"><span class="gbox">${ic('tick', 'sm')}</span><span class="gtx"><span class="glabel">${ic('heart', 'sm')} 기념</span>${esc(info.celebrate)}</span></button>` : ''}
      </section>

      <div class="seg" role="group" aria-label="보기 방식"><button data-action="mode" data-v="list" aria-pressed="${ui.tl === 'list'}">목록</button><button data-action="mode" data-v="map" aria-pressed="${ui.tl === 'map'}">지도 연동</button></div>
      ${ui.tl === 'map' ? (pts.length > 1
        ? `${google ? '<div class="mapbox gmap wide" data-gmap></div>' : `<div class="mapbox">${mapSVG(pts, { aspect: 1.35, sel: ui.sel, id: 'minimap', sim: true })}<span class="maptag">대략 위치 · 예시 지도</span></div>`}${simControls()}${mapKeyNote()}`
        : `<div class="card flat small muted">지도에 표시할 장소가 2곳 이상 있어야 해요.</div>`) : ''}

      ${list.length ? `<div class="tiny muted" style="margin:0 2px -4px">${ic('route', 'sm')} 등록한 순서대로 이어져요 · 오른쪽 손잡이를 끌어서 순서를 바꿔요</div>
      <ul class="tl" id="tl">${list.map((p) => {
        const s = statusOf(p, nowId);
        return `<li class="${s} ${ui.sel === p.id ? 'sel' : ''}" data-id="${p.id}">
          <div class="t num">${esc(p.time || '')}</div>
          <div class="rail"><button class="dot" data-action="toggle" data-id="${p.id}" aria-label="${esc(p.name)} 다녀왔어요 표시" aria-pressed="${p.done}">${s === 'done' ? ic('tick') : ic(KIND_ICON[p.kind] || 'pin')}</button></div>
          <div class="it" role="button" tabindex="0" data-action="edit" data-id="${p.id}">
            <div class="itbody"><b>${p.star === 'must' ? '<span class="star">★</span>' : p.star === 'opt' ? '<span class="star opt">☆</span>' : ''}${esc(p.name)}</b>${p.memo ? `<span>${esc(p.memo)}</span>` : ''}
              <div class="tagrow">${s === 'now' ? '<span class="nowbadge">지금</span>' : ''}${p.res ? `<span class="tag ${RES_CLASS[p.res]}">${resLabel(p.res)}</span>` : ''}</div></div>
            <span class="grip" role="img" aria-label="끌어서 순서 바꾸기" title="끌어서 순서 바꾸기">${ic('grip', 'fill')}</span>
          </div></li>`;
      }).join('')}</ul>`
        : `<div class="card flat" style="text-align:center;padding:26px 14px"><b>${info.title === '일정 없음' ? '일정 없는 날이에요' : '아직 일정이 없어요'}</b><div class="small muted" style="margin:4px 0 12px">하고 싶은 게 생기면 그때 하나씩 추가해요</div><button class="btn" data-action="add">${ic('plus', 'sm')}장소 추가</button></div>`}

      ${selPlan && selPlan.q ? `<div class="card row sp"><div class="grow"><div class="tiny muted">선택한 장소</div><b>${esc(selPlan.name)}</b></div><div class="row" style="gap:6px">${navButtons(selPlan.q)}</div></div>` : ''}
    </div>`;
  },

  mount(el) {
    keepChipPosition(el.querySelector('.chips'), `timeline-days-${ui.region ?? 'all'}`); // 날짜 바는 누른 자리에 그대로
    el.querySelector('li.sel')?.scrollIntoView({ block: 'nearest' });
    // 지도 연동 보기: 재생하면 지나가는 장소의 카드가 목록에서 같이 강조돼요
    const slot = el.querySelector('[data-gmap]');
    if (ui.tl === 'map' && (slot || el.querySelector('#route'))) {
      const shown = mapPoints(ui.day);
      const onStep = (plan) => {
        el.querySelectorAll('#tl li.sim-cur').forEach((x) => x.classList.remove('sim-cur'));
        const li = el.querySelector(`#tl li[data-id="${plan.id}"]`);
        if (!li) return;
        li.classList.add('sim-cur');
        if (sim.playing) li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      };
      if (!slot) sim.init(el, shown, { onStep });
      else {
        showMap(slot, { view: `timeline-${ui.day}`, main: shown, sel: ui.sel, onPick: (id) => { ui.sel = id; nav.rerender(); } })
          .then((surface) => { if (surface && slot.isConnected) sim.init(el, shown, { onStep, surface }); });
      }
    }
    const tl = el.querySelector('#tl');
    if (!tl) return;
    const before = [...tl.children].map((x) => x.dataset.id).join();
    makeSortable(tl, {
      item: 'li', handle: '.grip', scroller: el,
      async onReorder(ids) {
        if (ids.join() === before) return;           // 제자리에 놓았으면 아무것도 안 해요
        await reorderDay(ui.day, ids);
        toast('순서를 바꿨어요');
        nav.rerender();
      },
    });
  },

  unmount() { sim.stop(); },

  changes: {
    region(el) { if (pickRegion(Number(el.value))) sim.reset(); nav.rerender(); },
  },

  actions: {
    day(el) { ui.day = Number(el.dataset.n); ui.sel = null; sim.reset(); nav.rerender(); },
    play() { sim.toggle(); },
    mode(el) { ui.tl = el.dataset.v; nav.rerender(); },
    add() { openPlanSheet({ day: ui.day }); },
    edit(el) { ui.sel = el.dataset.id; openPlanSheet({ id: el.dataset.id }); },
    async toggle(el) { await toggleDone(el.dataset.id); nav.rerender(); },
    'pick-marker'(el) { ui.sel = el.dataset.id; nav.rerender(); },
    gkey() { openMapKey(); },
    // 오늘의 사진 / 기념 체크
    async goal(el) {
      const trip = store.trip(), day = trip.days.find((x) => x.n === ui.day), key = el.dataset.kind === 'photo' ? 'photoDone' : 'celebrateDone';
      day[key] = !day[key];
      await store.save('trips', trip);
      nav.rerender();
    },
  },
};
