// 홈 화면: 여행 전에는 D-day와 준비 현황, 여행 중에는 "지금" 할 일과 오늘의 사진·기념, 여행 뒤에는 돌아보기
import { store } from '../store.js';
import { ic } from '../icons.js';
import { KIND_ICON, getNow, tripPhase } from '../config.js';
import { dayPlans, toggleDone } from '../lib/plans.js';
import { navButtons } from '../lib/links.js';
import { esc, md, dow } from '../utils.js';
import { nav } from '../nav.js';
import { toast, ui } from '../ui.js';

const TILES = [['transport', 'train', '교통'], ['stay', 'bed', '숙소'], ['checklist', 'check', '체크리스트'], ['expense', 'wallet', '지출'],
  ['weather', 'sun', '날씨'], ['journal', 'book', '기록'], ['plan', 'plus', '계획 입력'], ['sync', 'sync', '데이터']];

const tiles = () => `<div class="tiles">${TILES.map(([id, icon, label]) => `<button data-go="${id}"><span class="ibox">${ic(icon)}</span>${label}</button>`).join('')}</div>`;

function hero(trip, phase, plans) {
  const done = plans.filter((p) => p.done).length;
  const members = `<div class="avatars">${trip.members.map((m) => `<span style="background:${m.color}" title="${esc(m.name)}">${esc([...m.name][0] || '')}</span>`).join('')}</div>`;
  const dates = `${trip.start.replaceAll('-', '.')} – ${trip.end.replaceAll('-', '.')}`;
  if (phase.state === 'before') {
    return `<section class="hero"><div class="eb">${ic('pin', 'sm')}출발까지</div><div class="num" style="font:400 56px/1.05 var(--f-disp);margin-top:4px">D-${phase.dday}</div>
      <h2 style="font-size:24px">${esc(trip.name)}</h2><div class="small" style="opacity:.9">${dates} · ${esc(trip.cities)}</div>
      <div class="row sp" style="margin-top:12px">${members}<span class="tiny" style="opacity:.9">일정 ${plans.length}곳</span></div></section>`;
  }
  const label = phase.state === 'during' ? `여행 중 · Day ${phase.dayNo || '-'} / ${trip.days.length}` : '여행을 마쳤어요';
  return `<section class="hero"><div class="eb">${ic('pin', 'sm')}${label}</div><h2>${esc(trip.name)}</h2><div class="small" style="opacity:.9">${dates}</div>
    <div class="row sp" style="margin-top:12px">${members}<span class="tiny" style="opacity:.9">다녀온 곳 ${done} / ${plans.length}</span></div>
    <div class="bar"><i style="width:${plans.length ? done / plans.length * 100 : 0}%"></i></div></section>`;
}

// ---- 여행 전 ----
function before(trip) {
  const ck = store.all('checklist'), left = ck.filter((c) => !c.done), done = ck.length - left.length;
  const need = store.all('plans').filter((p) => p.res === 'need' && !p.done).sort((a, b) => a.day - b.day || a.order - b.order);
  const d1 = dayPlans(trip.days[0].n).slice(0, 4);
  const dayOf = (p) => trip.days.find((d) => d.n === p.day);
  return `
    <button class="card" data-go="checklist"><div class="row sp"><b>출발 전 체크리스트</b><span class="small muted num">${done} / ${ck.length}</span></div>
      <div class="bar" style="margin:8px 0"><i style="width:${ck.length ? done / ck.length * 100 : 0}%"></i></div>
      ${left.slice(0, 3).map((c) => `<div class="small" style="padding:3px 0">${ic('alert', 'sm')} ${esc(c.text)}</div>`).join('')}
      ${left.length > 3 ? `<div class="tiny muted" style="margin-top:2px">외 ${left.length - 3}개</div>` : ''}</button>
    ${need.length ? `<section class="card"><div class="row sp"><b>예약해야 해요</b><span class="pill bad">${need.length}건</span></div>
      ${need.map((p) => { const d = dayOf(p); return `<div class="nextrow"><span class="ibox gray" style="width:30px;height:30px;border-radius:10px">${ic(KIND_ICON[p.kind] || 'pin', 'sm')}</span><div class="grow"><b class="small">${esc(p.name)}</b><div class="tiny muted">${md(d.date)}(${dow(d.date)}) ${esc(p.time || '')}</div></div></div>`; }).join('')}</section>` : ''}
    <section class="card"><div class="row sp"><b>첫날 미리보기</b><button class="btn sm soft" data-action="open-day" data-n="${trip.days[0].n}">일정 보기</button></div>
      <div class="tiny muted" style="margin:2px 0 4px">${md(trip.days[0].date)}(${dow(trip.days[0].date)}) · ${esc(trip.days[0].city)} · ${esc(trip.days[0].title)}</div>
      ${d1.map((p) => `<div class="nextrow"><span class="ibox gray" style="width:30px;height:30px;border-radius:10px">${ic(KIND_ICON[p.kind] || 'pin', 'sm')}</span><div class="grow"><b class="small">${esc(p.name)}</b><div class="tiny muted">${esc(p.time || '')}</div></div></div>`).join('')}</section>`;
}

// ---- 여행 중 ----
function during(trip, phase) {
  const info = trip.days.find((d) => d.n === phase.dayNo);
  if (!info) return `<section class="card"><b>오늘은 일정이 없는 날이에요</b></section>`;
  const todo = dayPlans(info.n).filter((p) => !p.done), cur = todo[0], next = todo.slice(1, 3);
  const goal = (kind, icon, label, text, doneFlag) => text ? `<button class="goal ${doneFlag ? 'done' : ''}" data-action="goal" data-kind="${kind}" aria-pressed="${!!doneFlag}"><span class="gbox">${ic('tick', 'sm')}</span><span class="gtx"><span class="glabel">${ic(icon, 'sm')} ${label}</span>${esc(text)}</span></button>` : '';
  return `
    <section class="card">
      <div class="tiny muted" style="margin-bottom:6px">Day ${info.n} · ${esc(info.city)} · ${esc(info.title)}</div>
      ${cur ? `<div class="now"><div class="ibox acc">${ic(KIND_ICON[cur.kind] || 'pin')}</div>
          <div class="grow"><div class="row sp"><span class="pill off">지금 · 다음 차례</span>${cur.time ? `<span class="tiny muted">${ic('clock', 'sm')} ${esc(cur.time)}</span>` : ''}</div>
            <b style="font-size:16px;display:block;margin-top:4px">${esc(cur.name)}</b><div class="small muted">${esc(cur.memo || '')}</div></div></div>
        <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn sm soft" data-action="done" data-id="${cur.id}">${ic('tick', 'sm')}다녀왔어요</button>${navButtons(cur.q)}</div>
        ${next.length ? `<hr class="dash"><div class="tiny muted" style="margin-bottom:2px">이어서</div>${next.map((n) => `<div class="nextrow"><span class="ibox gray" style="width:30px;height:30px;border-radius:10px">${ic(KIND_ICON[n.kind] || 'pin', 'sm')}</span><div class="grow"><b class="small">${esc(n.name)}</b><div class="tiny muted">${esc(n.time || n.memo || '')}</div></div></div>`).join('')}` : ''}`
      : `<div class="row"><span class="ibox">${ic('tick')}</span><div><b>오늘 일정을 모두 마쳤어요</b><div class="small muted">내일 계획을 살펴볼까요?</div></div></div>`}
    </section>
    ${info.photo || info.celebrate ? `<section class="card"><b class="small">오늘 잊지 말기</b>${goal('photo', 'camera', '오늘의 사진', info.photo, info.photoDone)}${goal('celebrate', 'heart', '기념', info.celebrate, info.celebrateDone)}</section>` : ''}
    ${info.note ? `<div class="card flat small">${esc(info.note)}</div>` : ''}`;
}

// ---- 여행 뒤 ----
const after = () => `<section class="card"><div class="row"><span class="ibox">${ic('heart')}</span><div class="grow"><b>다녀왔어요</b><div class="small muted">일기와 사진을 정리하고, 추억 영상을 만들어 보세요.</div></div></div>
  <button class="btn block" data-go="journal" style="margin-top:12px">${ic('book', 'sm')}여행 기록 열기</button></section>`;

export default {
  id: 'home', tab: 'home',

  async render() {
    const trip = store.trip(), phase = tripPhase(trip), plans = store.all('plans');
    const now = getNow();
    return `<div class="stack">
      <div class="row sp"><div><div class="tiny muted">${md(now.date)}(${dow(now.date)})</div><div class="small">${phase.state === 'before' ? '출발 준비 중' : phase.state === 'during' ? '여행 중' : '여행 끝'}</div></div><span class="pill brand">${ic('wifioff', 'sm')}오프라인 사용 가능</span></div>
      ${hero(trip, phase, plans)}
      ${phase.state === 'before' ? before(trip) : phase.state === 'during' ? during(trip, phase) : after()}
      ${tiles()}
      <button class="card flat" data-go="sync"><div class="row"><span class="ibox gray">${ic('sync')}</span>
        <div class="grow"><b>데이터 내보내기 · 가져오기</b><div class="tiny muted">${store.setting('lastExport') ? '마지막 내보내기 ' + esc(store.setting('lastExport')) : '아직 내보낸 적이 없어요'} · 암호화 파일로 함께 쓰기</div></div>${ic('chev')}</div></button>
    </div>`;
  },

  actions: {
    async done(el) { await toggleDone(el.dataset.id); toast('다녀온 곳에 체크했어요'); nav.rerender(); },
    'open-day'(el) { ui.day = Number(el.dataset.n); nav.go('timeline'); },
    async goal(el) {
      const trip = store.trip(), phase = tripPhase(trip), day = trip.days.find((x) => x.n === phase.dayNo);
      if (!day) return;
      const key = el.dataset.kind === 'photo' ? 'photoDone' : 'celebrateDone';
      day[key] = !day[key]; await store.save('trips', trip); nav.rerender();
    },
  },
};
