// 일정 타임라인
// - 날짜는 지역별로 묶어서 보여줘요 (제목줄의 지역 드롭다운 → 그 지역의 날짜).
// - 위 요약: Day·지역·날짜·날씨(누르면 날씨 화면) / 그날 제목 / 오늘의 미션(네모칸, 누르면 상세)
// - 카드 하나가 일정 하나예요. 위에서 아래로 "등록한 순서"대로 이어져요. (시간 순서가 아니에요)
// - 카드 오른쪽 손잡이를 끌어서 순서를 바꾸고, 그 아래 지도 아이콘은 구글 지도를 열어요.
// - 동그라미를 누르면 "다녀왔어요" 체크, 카드를 누르면 수정, 오른쪽 아래 + 로 추가.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { KIND_ICON, RES, tripPhase } from '../config.js';
import { dayPlans, toggleDone, reorderDay, nowPlanId, statusOf } from '../lib/plans.js';
import { makeSortable } from '../lib/sortable.js';
import { keepChipPosition } from '../lib/chipbar.js';
import { regionDays, pickRegion } from '../components/regionDays.js';
import { missionBlock, missionActions } from '../components/missionBlock.js';
import { weatherOf, weatherLook, refreshWeather } from '../lib/weather.js';
import { placeLink } from '../lib/links.js';
import { header } from '../components/header.js';
import { openPlanSheet } from '../components/planSheet.js';
import { openRecsFor } from './recs.js';
import { tripRegions, regionNameAt } from '../lib/regions.js';
import { ui, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';

const RES_CLASS = { done: 'ok', need: 'bad', rec: 'warn', check: 'info' };
const resLabel = (k) => RES.find((r) => r.key === k)?.label || '';
// 가게를 아직 안 정한 칸에는 추천을 볼 수 있는 버튼을 달아요
const undecided = (p) => p.kind === 'food' && p.res === 'check' && /안 정함|당일 결정/.test(p.memo || '');

async function summary(info) {
  const w = weatherOf(info), look = w && weatherLook(w.code);
  return `<section class="card dayhead">
    <button class="dayline" data-action="weather" aria-label="날씨 보기">
      <span class="grow">Day ${info.n} · ${esc(info.city)} · ${md(info.date)}(${dow(info.date)})</span>
      ${w ? `<span class="wx" title="${look[1]}">${ic(look[0])}<span class="num">${w.lo}° / ${w.hi}°</span></span>` : ''}${ic('chev', 'sm')}</button>
    <b class="daytitle">${esc(info.title)}</b>
    ${await missionBlock(info)}
  </section>`;
}

export default {
  id: 'timeline', tab: 'timeline',

  async render() {
    const trip = store.trip(), info = trip.days.find((x) => x.n === ui.day) || trip.days[0], list = dayPlans(info.n);
    const nowId = tripPhase(trip).dayNo === info.n ? nowPlanId(info.n) : null;
    const region = regionDays(trip, info.n, { chipsId: 'tl-days' });

    const toSummary = `<button class="hbtn" data-go="summary" aria-label="일정 요약" title="일정 요약">${ic('table', 'sm')}</button>`;

    return `${header('일정 타임라인', { right: toSummary + region.select })}<div class="stack" style="padding-bottom:64px">
      ${region.chips}
      ${await summary(info)}

      ${list.length ? `<ul class="tl" id="tl">${list.map((p) => {
        const s = statusOf(p, nowId);
        return `<li class="${s} ${ui.sel === p.id ? 'sel' : ''}" data-id="${p.id}">
          <div class="t num">${esc(p.time || '')}</div>
          <div class="rail"><button class="dot" data-action="toggle" data-id="${p.id}" aria-label="${esc(p.name)} 다녀왔어요 표시" aria-pressed="${p.done}">${s === 'done' ? ic('tick') : ic(KIND_ICON[p.kind] || 'pin')}</button></div>
          <div class="it" role="button" tabindex="0" data-action="edit" data-id="${p.id}">
            <div class="itbody"><b>${p.star === 'must' ? '<span class="star">★</span>' : ''}${esc(p.name)}</b>${p.memo ? `<span>${esc(p.memo)}</span>` : ''}
              <div class="tagrow">${s === 'now' ? '<span class="nowbadge">지금</span>' : ''}${p.res ? `<span class="tag ${RES_CLASS[p.res]}">${resLabel(p.res)}</span>` : ''}${undecided(p) ? `<button class="btn sm line recbtn" data-action="recs" data-id="${p.id}">${ic('star', 'sm')}추천 보기</button>` : ''}</div></div>
            <div class="itside"><span class="grip" role="img" aria-label="끌어서 순서 바꾸기" title="끌어서 순서 바꾸기">${ic('grip', 'fill')}</span>
              ${p.q ? `<a class="maplink" href="${placeLink(p.q)}" target="_blank" rel="noopener" aria-label="${esc(p.name)} 구글 지도에서 보기" title="구글 지도에서 보기">${ic('pin')}</a>` : ''}</div>
          </div></li>`;
      }).join('')}</ul>`
        : `<div class="card flat" style="text-align:center;padding:26px 14px"><b>${info.title === '일정 없음' ? '일정 없는 날이에요' : '아직 일정이 없어요'}</b><div class="small muted" style="margin-top:4px">오른쪽 아래 + 로 하나씩 추가해요</div></div>`}
    </div>
    <button class="fab" data-action="add" aria-label="일정 추가" title="일정 추가">${ic('plus', 'lg')}</button>`;
  },

  mount(el) {
    keepChipPosition(el.querySelector('#tl-days'), `timeline-days-${ui.region ?? 'all'}`); // 날짜 바는 누른 자리에 그대로
    el.querySelector('li.sel')?.scrollIntoView({ block: 'nearest' });
    refreshWeather().then((changed) => { if (changed && location.hash === '#/timeline') nav.rerender(); });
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

  changes: {
    region(el) {
      const n = pickRegion(el.value, ui.day);
      if (n !== ui.day) { ui.day = n; ui.sel = null; }
      nav.rerender();
    },
  },

  actions: {
    ...missionActions,
    day(el) { ui.day = Number(el.dataset.n); ui.sel = null; nav.rerender(); },
    weather() {
      const info = store.trip().days.find((x) => x.n === ui.day) || store.trip().days[0];
      ui.wdate = info.date; nav.go('weather');
    },
    add() { openPlanSheet({ day: ui.day }); },
    recs(el) {
      const p = store.byId('plans', el.dataset.id), trip = store.trip(), stays = store.all('stays');
      const date = trip.days.find((d) => d.n === p.day)?.date;
      const hour = /(\d{1,2}:\d{2})/.exec(p.time || '')?.[1]?.padStart(5, '0') || '12:00';
      const region = regionNameAt(tripRegions(trip, stays), date, hour, store.all('transports'), stays);
      openRecsFor({ cat: /카페/.test(p.name + p.memo) ? '카페' : '음식', region, planId: p.id });
    },
    edit(el, e) {
      if (e.target.closest('a')) return; // 지도 아이콘은 지도만 열어요
      ui.sel = el.dataset.id; openPlanSheet({ id: el.dataset.id });
    },
    async toggle(el) { await toggleDone(el.dataset.id); nav.rerender(); },
  },
};
