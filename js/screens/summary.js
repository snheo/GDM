// 일정 요약: 달력 / 표로 여행 전체를 한눈에
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { segment } from '../components/segment.js';
import { dayPlans } from '../lib/plans.js';
import { nightOf, cityColor, shortName } from '../lib/nights.js';
import { tripPhase } from '../config.js';
import { ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';

let mode = 'cal'; // 'cal' 달력 | 'tbl' 표
let picked = '';  // 달력에서 고른 날짜

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
const movesOf = (date) => store.all('transports').filter((t) => t.date === date).sort((a, b) => (a.depTime || '').localeCompare(b.depTime || ''));
const moveIcon = (t) => ic(t.kind === 'plane' ? 'plane' : 'train', 'sm');
const moveLine = (t) => `<div class="smove">${moveIcon(t)}<span>${esc(t.kind === 'plane' ? t.title.split(' ').pop() : t.title)} ${esc(t.depTime)}→${esc(t.arrTime)}</span></div>`;

// 달력 칸은 좁아서, 옮겨 가는 날은 도착하는 곳만 적어요
const cellCity = (city) => { const parts = String(city).split('→'); return (parts.length > 1 ? '→' : '') + parts[parts.length - 1].trim(); };

// 여행이 걸쳐 있는 주만 그려요
function calendar(days) {
  const byDate = new Map(days.map((d) => [d.date, d]));
  const months = [...new Set(days.map((d) => d.date.slice(0, 7)))];
  return months.map((ym) => {
    const [y, m] = ym.split('-').map(Number);
    const first = new Date(y, m - 1, 1).getDay(), last = new Date(y, m, 0).getDate();
    const weeks = [];
    for (let start = 1 - first; start <= last; start += 7) {
      const cells = Array.from({ length: 7 }, (_, i) => {
        const n = start + i;
        if (n < 1 || n > last) return { n: 0 };
        return { n, day: byDate.get(`${ym}-${String(n).padStart(2, '0')}`) };
      });
      if (cells.some((c) => c.day)) weeks.push(cells);
    }
    return `<section class="card cal"><b class="small">${y}년 ${m}월</b>
      <div class="calgrid">${WEEK.map((w) => `<span class="calw">${w}</span>`).join('')}${weeks.flat().map(({ n, day }) => {
        if (!day) return `<span class="cout">${n || ''}</span>`;
        const moves = movesOf(day.date);
        return `<button class="cday ${cityColor(nightOf(day.date))}" data-action="pick" data-date="${day.date}" aria-pressed="${day.date === picked}" aria-label="${md(day.date)} ${esc(day.city)}">
          <b class="num">${n}</b><span>${esc(cellCity(day.city))}</span>${moves.length ? moveIcon(moves[0]) : ''}</button>`;
      }).join('')}</div></section>`;
  }).join('');
}

function dayCard(d) {
  const stay = nightOf(d.date), moves = movesOf(d.date), plans = dayPlans(d.n);
  return `<section class="card">
    <div class="tiny muted">Day ${d.n} · ${md(d.date)}(${dow(d.date)}) · ${esc(d.city)}</div>
    <b class="daytitle">${esc(d.title)}</b>
    ${moves.map(moveLine).join('')}
    ${plans.length ? `<ul class="splans">${plans.map((p) => `<li><span class="num">${esc(p.time || '')}</span><span>${esc(p.name)}</span></li>`).join('')}</ul>` : ''}
    ${stay ? `<div class="smove">${ic('bed', 'sm')}<span>${esc(shortName(stay))}</span></div>` : ''}
    <button class="btn sm line" data-action="go-day" data-n="${d.n}" style="margin-top:10px">${ic('cal', 'sm')}타임라인에서 보기</button></section>`;
}

function table(days) {
  return `<section class="card stblbox"><table class="stbl"><thead><tr><th>날짜</th><th>일정</th><th>숙소</th></tr></thead><tbody>${days.map((d) => {
    const stay = nightOf(d.date);
    return `<tr data-action="go-day" data-n="${d.n}" tabindex="0"><td class="${cityColor(stay)}"><b class="num">${md(d.date)}</b><div class="tiny muted">${dow(d.date)}</div></td>
      <td><div class="tiny muted">${esc(d.city)}</div><b>${esc(d.title)}</b>${movesOf(d.date).map(moveLine).join('')}</td>
      <td class="tiny">${stay ? esc(shortName(stay)) : '–'}</td></tr>`;
  }).join('')}</tbody></table></section>`;
}

export default {
  id: 'summary', tab: 'more',

  async render() {
    const trip = store.trip(), days = trip.days;
    const today = days.find((d) => d.n === tripPhase(trip).dayNo);
    if (!days.some((d) => d.date === picked)) picked = (today || days[0]).date;
    return `${header('일정 요약', { back: 'timeline' })}<div class="stack">
      ${segment([['cal', ic('cal'), '달력'], ['tbl', ic('table'), '표']], mode)}
      ${mode === 'cal' ? calendar(days) + dayCard(days.find((d) => d.date === picked)) : table(days)}
    </div>`;
  },

  actions: {
    mode(el) { mode = el.dataset.v; nav.rerender(); },
    pick(el) { picked = el.dataset.date; nav.rerender(); },
    'go-day'(el) { ui.day = Number(el.dataset.n); nav.go('timeline'); },
  },
};
