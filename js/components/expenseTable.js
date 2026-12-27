// 지출 표 보기: 엑셀처럼 열 제목을 눌러 거르고, 거른 결과의 합계를 보여줘요
import { ic } from '../icons.js';
import { filterHead, openColumnFilter } from './columnFilter.js';
import { EXPENSE_CATS, PAY_METHODS } from '../config.js';
import { NONE, money, inKrw, sum, dot, payerOf, methodOf, memberNames, ordered, payTable } from '../lib/expense.js';
import { esc, krw, md, dow } from '../utils.js';

const COLS = {
  date: { label: '날짜', get: (e) => e.date, show: (v) => `${md(v)}(${dow(v)})`, order: (vs) => [...vs].sort() },
  cat: { label: '분류', get: (e) => e.cat, order: (vs) => ordered(vs, Object.keys(EXPENSE_CATS)) },
  payer: { label: '결제자', get: payerOf, order: (vs) => ordered(vs, [...memberNames(), NONE]) },
  method: { label: '수단', get: methodOf, order: (vs) => ordered(vs, [...PAY_METHODS, NONE]) },
};
const off = { date: new Set(), cat: new Set(), payer: new Set(), method: new Set() }; // 열마다 체크를 뺀 값
const SORTS = ['date', 'high', 'low']; // 날짜순 → 큰 금액부터 → 작은 금액부터
let sort = 'date';

const passes = (e) => Object.entries(COLS).every(([k, c]) => !off[k].has(c.get(e)));
export const resetFilters = () => Object.values(off).forEach((s) => s.clear());
export const nextSort = () => { sort = SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length]; };
// 방금 적은 항목이 필터에 가려지지 않게
export const showAgain = (row) => Object.entries(COLS).forEach(([k, c]) => off[k].delete(c.get(row)));

const head = (key) => filterHead(key, COLS[key].label, off[key].size);

export function tableView(list) {
  if (!list.length) return '<div class="card flat small muted" style="text-align:center;padding:18px">아직 지출이 없어요. 오른쪽 아래 + 로 적어 보세요.</div>';
  const rows = list.filter(passes).sort((a, b) => sort === 'high' ? inKrw(b) - inKrw(a) : sort === 'low' ? inKrw(a) - inKrw(b)
    : a.date.localeCompare(b.date) || (a.updatedAt || 0) - (b.updatedAt || 0));
  const cats = ordered([...new Set(rows.map((e) => e.cat))], Object.keys(EXPENSE_CATS));
  const filtering = rows.length !== list.length;
  return `<section class="card">
      <div class="row sp"><span class="tiny muted">${filtering ? `거른 결과 ${rows.length}건 / 전체 ${list.length}건` : `전체 ${list.length}건`} (원화 환산)</span>
        ${Object.values(off).some((s) => s.size) ? '<button class="btn sm line" data-action="reset-filter">필터 지우기</button>' : ''}</div>
      <div class="big num">${krw(sum(rows))}</div>
      ${payTable(rows)}
      <div class="row" style="flex-wrap:wrap;gap:6px 12px;margin-top:10px">${cats.map((c) => `<span class="tiny row" style="gap:5px">${dot(c)}${esc(c)} <span class="num muted">${krw(sum(rows.filter((e) => e.cat === c)))}</span></span>`).join('')}</div></section>
    <section class="card xbox"><table class="xtable xlist">
      <thead><tr><th>${head('date')}</th><th>${head('cat')}</th><th>${head('payer')}</th><th>${head('method')}</th>
        <th><button class="fh${sort !== 'date' ? ' on' : ''}" data-action="sort" aria-label="금액순 정렬">금액${sort === 'high' ? ic('down') : sort === 'low' ? ic('up') : ''}</button></th></tr></thead>
      <tbody>${rows.map((e) => `<tr data-action="edit" data-id="${e.id}" role="button" tabindex="0">
        <td class="num">${md(e.date)}</td>
        <td class="memo">${dot(e.cat)}${esc(e.cat)}${e.memo ? `<div class="tiny muted">${esc(e.memo)}</div>` : ''}</td>
        <td>${e.payer ? esc(e.payer) : '<span class="muted">-</span>'}</td>
        <td>${e.method ? esc(e.method) : '<span class="muted">-</span>'}</td>
        <td class="amt num"><b>${money(e.amount, e.cur)}</b>${e.cur !== 'KRW' && inKrw(e) ? `<div class="tiny muted">${krw(inKrw(e))}</div>` : ''}</td></tr>`).join('')
        || '<tr><td colspan="5" class="muted" style="text-align:center">조건에 맞는 지출이 없어요</td></tr>'}</tbody></table></section>`;
}

// 한 열의 값을 골라 거르는 창
export function openFilter(key, list, done) {
  const col = COLS[key];
  openColumnFilter({
    label: col.label, values: col.order([...new Set(list.map(col.get))]), off: off[key], show: col.show,
    note: (v) => { const mine = list.filter((e) => col.get(e) === v); return `${mine.length}건 · ${krw(sum(mine))}`; },
    apply: (next) => { off[key] = next; done(); },
  });
}
