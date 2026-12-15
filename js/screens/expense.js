// 지출 기록(가계부): 통화별(CAD · USD · KRW) 합계, 당일 환율, 항목별 비율, 추가/삭제
// 환율은 "1 외화 = 몇 원"으로 적어요. 오프라인에서도 직접 입력할 수 있어요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { EXPENSE_CATS, CURRENCIES, getNow } from '../config.js';
import { header } from '../components/header.js';
import { toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, krw, md, dow, formValues } from '../utils.js';

const money = (n, cur) => (cur === 'KRW' ? '₩' : cur + ' ') + (cur === 'KRW' ? Math.round(n) : Math.round(n * 100) / 100).toLocaleString('ko-KR');
const rateOf = (cur) => cur === 'KRW' ? 1 : Number(store.setting('rate:' + cur, 0)) || 0;
let formCur = 'CAD'; // 지출 추가 때 고른 통화를 기억해요

export default {
  id: 'expense', tab: 'more',

  async render() {
    const trip = store.trip(), list = store.all('expenses');
    const today = getNow().date;
    const byCur = {}; list.forEach((e) => { byCur[e.cur] = (byCur[e.cur] || 0) + e.amount; });
    const totalKrw = list.reduce((a, e) => a + (e.rate ? e.amount * e.rate : 0), 0);
    const missing = list.some((e) => !e.rate);
    const cats = {}; list.forEach((e) => { cats[e.cat] = (cats[e.cat] || 0) + (e.rate ? e.amount * e.rate : 0); });
    const catTotal = Object.values(cats).reduce((a, b) => a + b, 0);
    const dates = [...new Set(list.map((e) => e.date))].sort().reverse();
    return `${header('지출 기록')}<div class="stack">
      <section class="card">
        <div class="tiny muted">총 지출 (원화 환산)</div><div class="big num">${list.length ? krw(totalKrw) : '₩0'}</div>
        <div class="row" style="flex-wrap:wrap;gap:4px 12px;margin-top:4px">${Object.entries(byCur).map(([c, v]) => `<span class="small num muted">${money(v, c)}</span>`).join('') || '<span class="small muted">아직 기록이 없어요</span>'}</div>
        <div class="small muted" style="margin-top:2px">${trip.members.length > 1 ? `1인 ${krw(totalKrw / trip.members.length)} · ` : ''}예산 상한 없음${missing ? ' · 환율이 없는 항목은 원화에 포함되지 않았어요' : ''}</div>
        ${catTotal ? `<div style="display:flex;height:10px;border-radius:99px;overflow:hidden;margin-top:12px;gap:2px">${Object.entries(cats).map(([c, v]) => `<i style="width:${v / catTotal * 100}%;background:${EXPENSE_CATS[c] || '#888'}"></i>`).join('')}</div>
        <div class="row" style="flex-wrap:wrap;gap:6px 12px;margin-top:8px">${Object.entries(cats).map(([c, v]) => `<span class="tiny row" style="gap:5px"><i style="width:9px;height:9px;border-radius:3px;background:${EXPENSE_CATS[c] || '#888'};display:inline-block"></i>${esc(c)} <span class="num muted">${krw(v)}</span></span>`).join('')}</div>` : ''}</section>

      <section class="card flat"><b class="small">당일 환율 (1 외화 = ₩)</b><div class="tiny muted" style="margin:2px 0 8px">인터넷이 될 때 확인해서 적어 두세요. 지출을 기록할 때 이 환율이 같이 저장돼요. (${md(today)} 기준)</div>
        <div class="grid2">${['CAD', 'USD'].map((c) => `<div class="field"><label class="lbl" for="rate-${c}">${c}</label><input class="inp num" id="rate-${c}" data-change="rate" data-cur="${c}" inputmode="decimal" value="${rateOf(c) || ''}" placeholder="예: 1000"></div>`).join('')}</div></section>

      <section class="card"><b class="small">지출 추가</b>
        <form data-form="add" class="stack" style="gap:8px;margin-top:8px">
          <div class="grid2"><div class="field"><label class="lbl" for="ex-a">금액</label><input class="inp num" id="ex-a" name="amount" inputmode="decimal" placeholder="예: 18.5" required></div>
            <div class="field"><label class="lbl" for="ex-u">통화</label><select class="inp" id="ex-u" name="cur">${CURRENCIES.map((c) => `<option ${c === formCur ? 'selected' : ''}>${c}</option>`).join('')}</select></div></div>
          <div class="grid2"><div class="field"><label class="lbl" for="ex-c">분류</label><select class="inp" id="ex-c" name="cat">${Object.keys(EXPENSE_CATS).map((c) => `<option>${c}</option>`).join('')}</select></div>
            <div class="field"><label class="lbl" for="ex-b">결제한 사람</label><select class="inp" id="ex-b" name="by">${trip.members.map((m) => `<option>${esc(m.name)}</option>`).join('')}</select></div></div>
          <div class="field"><label class="lbl" for="ex-m">메모</label><input class="inp" id="ex-m" name="memo" placeholder="예: Japadog"></div>
          <button class="btn" type="submit">${ic('plus', 'sm')}기록</button></form></section>

      ${dates.map((d) => { const day = list.filter((e) => e.date === d);
        return `<div class="sec-t"><h3>${md(d)}(${dow(d)})</h3></div>
        <section class="card" style="padding:4px 14px">${[...day].reverse().map((e) => `<div class="ex"><i style="width:10px;height:10px;border-radius:3px;background:${EXPENSE_CATS[e.cat] || '#888'};flex:none"></i>
          <div class="grow"><b class="small">${esc(e.memo)}</b><div class="tiny muted">${esc(e.cat)} · ${esc(e.by)} 결제${e.rate ? ` · 환율 ${e.rate}` : ' · 환율 없음'}</div></div>
          <div style="text-align:right"><b class="num small">${money(e.amount, e.cur)}</b>${e.rate && e.cur !== 'KRW' ? `<div class="tiny muted num">${krw(e.amount * e.rate)}</div>` : ''}</div>
          <button class="xbtn" data-action="remove" data-id="${e.id}" aria-label="삭제">${ic('x', 'sm')}</button></div>`).join('')}</section>`; }).join('')}
    </div>`;
  },

  actions: {
    async remove(el) { await store.remove('expenses', el.dataset.id); toast('삭제했어요'); nav.rerender(); },
  },
  changes: {
    async rate(el) {
      const v = parseFloat(el.value);
      if (el.value.trim() && !(v > 0)) { toast('환율을 숫자로 입력해 주세요'); return; }
      await store.setSetting('rate:' + el.dataset.cur, v > 0 ? v : 0); toast(v > 0 ? `${el.dataset.cur} 환율 ${v} 로 저장했어요` : '환율을 비웠어요');
    },
  },
  forms: {
    async add(form) {
      const f = formValues(form);
      const amount = parseFloat(String(f.amount).replace(/,/g, ''));
      if (!(amount > 0)) { toast('금액을 숫자로 입력해 주세요'); return; }
      formCur = f.cur;
      const rate = rateOf(f.cur);
      await store.save('expenses', { tripId: store.trip().id, date: getNow().date, cat: f.cat, memo: f.memo.trim() || '메모 없음', amount, cur: f.cur, rate, by: f.by });
      toast(rate || f.cur === 'KRW' ? `${money(amount, f.cur)} 기록했어요` : `${money(amount, f.cur)} 기록 · 환율을 적으면 원화로 보여요`); nav.rerender();
    },
  },
};
