// 지출 계산에 같이 쓰는 것들 (달력 보기와 표 보기)
import { store } from '../store.js';
import { EXPENSE_CATS, PAY_METHODS } from '../config.js';
import { rateOf } from './rates.js';
import { esc, krw } from '../utils.js';

export const NONE = '미입력'; // 결제자·수단을 적기 전에 남긴 기록

export const money = (n, cur) => (cur === 'KRW' ? '₩' : cur + ' ') + (cur === 'KRW' ? Math.round(n) : Math.round(n * 100) / 100).toLocaleString('ko-KR');
// 원화 환산. 기록할 때 환율이 없었던 항목은 지금 환율로 계산해요. 그것도 없으면 0
export const inKrw = (e) => e.amount * (e.cur === 'KRW' ? 1 : e.rate || rateOf(e.cur));
export const sum = (list) => list.reduce((a, e) => a + inKrw(e), 0);
export const dot = (cat) => `<i class="xdot" style="background:${EXPENSE_CATS[cat] || '#888'}"></i>`;

export const payerOf = (e) => e.payer || NONE;
export const methodOf = (e) => e.method || NONE;
export const memberNames = () => (store.trip()?.members || []).map((m) => m.name);
// 정해 둔 순서대로 놓고, 거기 없는 값은 뒤에
export const ordered = (values, first) => [...first.filter((v) => values.includes(v)), ...values.filter((v) => !first.includes(v))];

// 결제자 × 결제수단 합계표 (원화 환산)
export function payTable(list) {
  if (!list.length) return '';
  const who = ordered([...new Set(list.map(payerOf))], memberNames());
  const how = ordered([...new Set(list.map(methodOf))], PAY_METHODS);
  const cell = (rows) => `<td class="num">${krw(sum(rows))}</td>`;
  return `<div class="xscroll"><table class="xtable xsum">
    <thead><tr><th>결제자</th>${how.map((h) => `<th>${esc(h)}</th>`).join('')}<th>합계</th></tr></thead>
    <tbody>${who.map((w) => {
      const mine = list.filter((e) => payerOf(e) === w);
      return `<tr><td>${esc(w)}</td>${how.map((h) => cell(mine.filter((e) => methodOf(e) === h))).join('')}${cell(mine)}</tr>`;
    }).join('')}</tbody>
    <tfoot><tr><td>합계</td>${how.map((h) => cell(list.filter((e) => methodOf(e) === h))).join('')}${cell(list)}</tr></tfoot></table></div>`;
}
