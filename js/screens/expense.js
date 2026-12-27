// 지출 기록(가계부): 달력 보기(총 지출, 당일 환율, 날짜별 달력, 고른 날의 상세표)와 표 보기(필터·통계), 오른쪽 아래 + 버튼으로 추가
// 환율은 "1 외화 = 몇 원"이에요. (lib/rates.js 에서 자동으로 받아요)
import { store } from '../store.js';
import { ic } from '../icons.js';
import { EXPENSE_CATS, CURRENCIES, PAY_METHODS, getNow } from '../config.js';
import { header } from '../components/header.js';
import { regionFilter } from '../components/regionFilter.js';
import { segment } from '../components/segment.js';
import { tableView, openFilter, resetFilters, nextSort, showAgain } from '../components/expenseTable.js';
import { money, inKrw, sum, dot, memberNames, payTable } from '../lib/expense.js';
import { tripRegions, regionNameAt } from '../lib/regions.js';
import { rateOf, refreshRates, setRates } from '../lib/rates.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, krw, md, dow, formValues } from '../utils.js';

// 달력 칸에 들어갈 짧은 금액
const short = (n) => n >= 10000 ? (Math.round(n / (n >= 1000000 ? 10000 : 1000)) / (n >= 1000000 ? 1 : 10)).toLocaleString('ko-KR') + '만' : Math.round(n).toLocaleString('ko-KR');

let selected = '';  // 달력에서 고른 날짜
let month = '';     // 보고 있는 달 'YYYY-MM'
let seenToday = ''; // 날짜가 바뀌면 오늘로 다시 맞춰요
let lastArea = '';
let mode = 'cal';   // 'cal' 달력 | 'tbl' 표
let shown = [];     // 지금 지역에서 보이는 지출 (필터 창이 써요)

const pick = (date) => { selected = date; month = date.slice(0, 7); };

// 처음 열었거나 날짜가 바뀌었으면 오늘, 지역을 바꿨으면 그 지역의 오늘(없으면 첫날)
function syncSelection(area) {
  const today = getNow().date;
  if (seenToday !== today) { seenToday = today; pick(today); }
  if (area.name !== lastArea) {
    lastArea = area.name;
    const region = area.regions.find((r) => r.name === area.name);
    if (region && !area.hasDate(selected)) pick(area.hasDate(today) ? today : region.days[0].date);
  }
}

function calendar(trip, list) {
  const [y, m] = month.split('-').map(Number);
  const first = new Date(y, m - 1, 1).getDay(), count = new Date(y, m, 0).getDate();
  const today = getNow().date;
  const byDate = {}; list.forEach((e) => { (byDate[e.date] ||= []).push(e); });
  const cells = Array.from({ length: first }, () => '<span></span>');
  for (let d = 1; d <= count; d++) {
    const date = `${month}-${String(d).padStart(2, '0')}`;
    const items = byDate[date], total = items ? sum(items) : 0;
    const cls = ['cal-day', date >= trip.start && date <= trip.end ? 'trip' : '', date === today ? 'today' : ''].filter(Boolean).join(' ');
    cells.push(`<button class="${cls}" data-action="pick" data-date="${date}" aria-pressed="${date === selected}" aria-label="${m}월 ${d}일${items ? ' ' + krw(total) : ''}"><span>${d}</span><b class="num">${items ? (total ? short(total) : '•') : ''}</b></button>`);
  }
  const monthTotal = sum(list.filter((e) => e.date.startsWith(month)));
  return `<section class="card cal">
    <div class="row sp"><button class="xbtn" data-action="month" data-step="-1" aria-label="이전 달">${ic('back', 'sm')}</button>
      <div class="small"><b>${y}년 ${m}월</b>${monthTotal ? ` <span class="muted num">${krw(monthTotal)}</span>` : ''}</div>
      <button class="xbtn" data-action="month" data-step="1" aria-label="다음 달">${ic('chev', 'sm')}</button></div>
    <div class="cal-grid">${['일', '월', '화', '수', '목', '금', '토'].map((w) => `<span class="cal-w">${w}</span>`).join('')}${cells.join('')}</div></section>`;
}

function detail(list) {
  const day = list.filter((e) => e.date === selected).sort((a, b) => (a.updatedAt || 0) - (b.updatedAt || 0));
  const title = `<div class="sec-t"><h3>${md(selected)}(${dow(selected)})</h3><span class="num">${day.length ? `${day.length}건` : ''}</span></div>`;
  if (!day.length) return `${title}<div class="card flat small muted" style="text-align:center;padding:18px">이날 지출이 없어요. 오른쪽 아래 + 로 적어 보세요.</div>`;
  return `${title}<section class="card" style="padding:4px 12px"><table class="xtable">
    <thead><tr><th>분류</th><th>메모</th><th>금액</th></tr></thead>
    <tbody>${day.map((e) => `<tr data-action="edit" data-id="${e.id}" role="button" tabindex="0">
      <td>${dot(e.cat)}${esc(e.cat)}</td>
      <td class="memo">${esc(e.memo) || '<span class="muted">-</span>'}${e.payer || e.method ? `<div class="tiny muted">${esc([e.payer, e.method].filter(Boolean).join(' · '))}</div>` : ''}</td>
      <td class="amt num"><b>${money(e.amount, e.cur)}</b>${e.cur !== 'KRW' && inKrw(e) ? `<div class="tiny muted">${krw(inKrw(e))}</div>` : ''}</td></tr>`).join('')}</tbody>
    <tfoot><tr><td colspan="2">합계</td><td class="amt num">${krw(sum(day))}</td></tr></tfoot></table></section>
    <div class="tiny muted" style="text-align:center">줄을 누르면 고치거나 지울 수 있어요</div>`;
}

function rateLine() {
  const date = store.setting('rateDate', '');
  const values = ['CAD', 'USD'].map((c) => `${c} <b class="num">${rateOf(c) ? rateOf(c).toLocaleString('ko-KR') + '원' : '-'}</b>`).join('<span class="muted">·</span>');
  return `<div class="rateline"><button data-action="rates" aria-label="환율 직접 입력">${values}<span class="tiny muted">${date ? md(date) + ' 기준' : rateOf('CAD') || rateOf('USD') ? '직접 입력' : '받는 중이거나 인터넷이 필요해요'}</span></button>
    <button class="xbtn" data-action="refresh" aria-label="환율 새로 받기">${ic('sync', 'sm')}</button></div>`;
}

function openRates() {
  const f = (cur) => `<div class="field"><label class="lbl" for="rt-${cur}">1 ${cur} = 원</label><input class="inp num" id="rt-${cur}" name="${cur}" inputmode="decimal" value="${rateOf(cur) || ''}"></div>`;
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">환율 직접 입력</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px"><div class="tiny muted">인터넷이 없거나 다른 값을 쓰고 싶을 때 적어요. 내일부터는 다시 자동으로 받아요.</div>
      <div class="grid2">${f('CAD')}${f('USD')}</div><button class="btn block" type="submit">저장</button></form>`, {
    forms: { async save(form) {
      const v = formValues(form), num = (x) => parseFloat(String(x).replace(/,/g, ''));
      await setRates({ CAD: num(v.CAD), USD: num(v.USD) });
      sheet.close(); toast('환율을 저장했어요'); nav.rerender();
    } },
  });
}

// 그 날짜·시각에 있던 지역 (지난 날짜를 적으면 그날 낮을 기준으로 해요)
function cityAt(date) {
  const now = getNow(), stays = store.all('stays');
  return regionNameAt(tripRegions(store.trip(), stays), date, date === now.date ? now.time : '12:00', store.all('transports'), stays);
}
// 지역마다 마지막에 쓴 통화를 기억해요
const defaultCur = (city) => store.setting('cur:' + city) || store.setting('cur:last') || 'CAD';

function openForm(id) {
  const e = id ? store.byId('expenses', id) : null;
  const date = e?.date || selected || getNow().date;
  const cur = e?.cur || defaultCur(cityAt(date));
  const cat = e?.cat || Object.keys(EXPENSE_CATS)[0];
  const options = (items, on) => items.map((v) => `<option ${v === on ? 'selected' : ''}>${v}</option>`).join('');
  // 새로 적을 때는 마지막에 고른 결제자·수단을 그대로 골라 둬요. 예전 기록은 빈 채로 둬요
  const names = memberNames();
  const payer = e ? e.payer || '' : names.includes(store.setting('pay:who')) ? store.setting('pay:who') : names[0] || '';
  const method = e ? e.method || '' : store.setting('pay:how') || PAY_METHODS[0];
  if (payer && !names.includes(payer)) names.push(payer);
  const choice = (name, items, on) => `<div class="pick" role="radiogroup">${items.map((v) => `<label><input type="radio" name="${name}" value="${esc(v)}" ${v === on ? 'checked' : ''}><span>${esc(v)}</span></label>`).join('')}</div>`;
  let confirmDel = false;
  sheet.open(`<div class="row sp" style="margin-bottom:12px"><b style="font-size:16px">${e ? '지출 수정' : '지출 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="xform">
      <label for="ex-d">날짜</label><input class="inp num" id="ex-d" name="date" type="date" value="${date}" required>
      <label for="ex-a">금액</label><div class="amount"><input class="inp num" id="ex-a" name="amount" inputmode="decimal" autocomplete="off" placeholder="12345" value="${e ? e.amount : ''}" required>
        <select class="inp" name="cur" aria-label="통화">${options(CURRENCIES, cur)}</select></div>
      <label>결제자</label>${choice('payer', names, payer)}
      <label>수단</label>${choice('method', PAY_METHODS, method)}
      <label for="ex-c">분류</label><select class="inp" id="ex-c" name="cat">${options(Object.keys(EXPENSE_CATS), cat)}</select>
      <label for="ex-m">메모</label><textarea class="inp" id="ex-m" name="memo" rows="2" placeholder="예: 점심, 기념품">${esc(e?.memo || '')}</textarea>
      <button class="btn block" type="submit">${e ? '저장' : '기록'}</button>
      ${e ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button>` : ''}
    </form>`, {
    mount(s) { if (!e) s.querySelector('#ex-a').focus(); },
    forms: { async save(form) {
      const f = formValues(form);
      const amount = parseFloat(String(f.amount).replace(/,/g, ''));
      if (!(amount > 0)) { toast('금액을 숫자로 입력해 주세요'); return; }
      const city = e && e.date === f.date ? e.city || '' : cityAt(f.date);
      const rate = e && e.cur === f.cur && e.rate ? e.rate : rateOf(f.cur); // 고칠 때는 기록한 때의 환율을 지켜요
      const row = await store.save('expenses', { ...(e || { tripId: store.trip().id }), date: f.date, city, cat: f.cat, memo: f.memo.trim(), amount, cur: f.cur, rate, payer: f.payer || '', method: f.method || '' });
      if (!e) {
        await store.setSetting('cur:last', f.cur); if (city) await store.setSetting('cur:' + city, f.cur);
        await store.setSetting('pay:who', row.payer); await store.setSetting('pay:how', row.method);
      }
      showAgain(row);
      if (ui.filter.expense && ui.filter.expense !== city) ui.filter.expense = ''; // 방금 적은 항목이 가려지지 않게
      lastArea = ui.filter.expense || '';
      pick(f.date);
      sheet.close(); toast(e ? '저장했어요' : `${money(amount, f.cur)} 기록했어요`); nav.rerender();
    } },
    actions: { async delete() {
      if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      await store.remove('expenses', e.id); sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'expense', tab: 'more',

  async render() {
    const trip = store.trip(), area = regionFilter('expense');
    syncSelection(area);
    // 기록할 때 저장한 지역이 있으면 그것으로, 없으면 날짜로 골라요
    const list = store.all('expenses').filter((e) => !area.name || (e.city ? e.city === area.name : area.hasDate(e.date)));
    shown = list;
    const byCur = {}; list.forEach((e) => { byCur[e.cur] = (byCur[e.cur] || 0) + e.amount; });
    const totalKrw = sum(list);
    const missing = list.some((e) => !inKrw(e));
    const cats = {}; list.forEach((e) => { cats[e.cat] = (cats[e.cat] || 0) + inKrw(e); });
    const catTotal = Object.values(cats).reduce((a, b) => a + b, 0);
    const top = `${header('지출 기록', { right: area.select })}<div class="stack" style="padding-bottom:64px">
      ${segment([['cal', ic('cal'), '달력'], ['tbl', ic('table'), '표']], mode)}`;
    const fab = `</div>
    <button class="fab" data-action="add" aria-label="지출 추가" title="지출 추가">${ic('plus', 'lg')}</button>`;
    if (mode === 'tbl') return top + rateLine() + tableView(list) + fab;
    return `${top}
      <section class="card">
        <div class="tiny muted">${area.name ? esc(area.name) + ' 지출' : '총 지출'} (원화 환산)</div><div class="big num">${list.length ? krw(totalKrw) : '₩0'}</div>
        <div class="row" style="flex-wrap:wrap;gap:4px 12px;margin-top:4px">${Object.entries(byCur).map(([c, v]) => `<span class="small num muted">${money(v, c)}</span>`).join('') || '<span class="small muted">아직 기록이 없어요</span>'}</div>
        ${missing ? '<div class="small muted" style="margin-top:2px">환율이 없는 항목은 원화에 포함되지 않았어요</div>' : ''}
        ${catTotal ? `<div style="display:flex;height:10px;border-radius:99px;overflow:hidden;margin-top:12px;gap:2px">${Object.entries(cats).map(([c, v]) => `<i style="width:${v / catTotal * 100}%;background:${EXPENSE_CATS[c] || '#888'}"></i>`).join('')}</div>
        <div class="row" style="flex-wrap:wrap;gap:6px 12px;margin-top:8px">${Object.entries(cats).map(([c, v]) => `<span class="tiny row" style="gap:5px">${dot(c)}${esc(c)} <span class="num muted">${krw(v)}</span></span>`).join('')}</div>` : ''}
        ${list.length ? `<div style="margin-top:12px">${payTable(list)}</div>` : ''}</section>
      ${rateLine()}
      ${calendar(trip, list)}
      ${detail(list)}${fab}`;
  },

  mount() {
    refreshRates().then((changed) => { if (changed && location.hash === '#/expense') nav.rerender(); });
  },

  actions: {
    mode(el) { mode = el.dataset.v; nav.rerender(); },
    filter(el) { openFilter(el.dataset.col, shown, () => nav.rerender()); },
    'reset-filter'() { resetFilters(); nav.rerender(); },
    sort() { nextSort(); nav.rerender(); },
    add() { openForm(null); },
    edit(el) { openForm(el.dataset.id); },
    pick(el) { pick(el.dataset.date); nav.rerender(); },
    month(el) {
      const [y, m] = month.split('-').map(Number), t = new Date(y, m - 1 + Number(el.dataset.step), 1);
      const next = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
      const trip = store.trip(), today = getNow().date;
      // 달을 넘기면 그 달의 오늘 → 여행 첫날 → 1일 순으로 골라요
      pick(today.startsWith(next) ? today : trip.start.startsWith(next) ? trip.start : `${next}-01`);
      nav.rerender();
    },
    rates() { openRates(); },
    async refresh() {
      const result = await refreshRates({ force: true });
      toast(result ? '환율을 새로 받았어요' : '환율을 받지 못했어요. 인터넷을 확인해 주세요');
      if (result && location.hash === '#/expense') nav.rerender();
    },
  },
  changes: {
    area(el) { ui.filter.expense = el.value; nav.rerender(); },
  },
};
