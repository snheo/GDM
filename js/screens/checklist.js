// 체크리스트: 서류 / 나라별 / 날씨별 준비물. 체크, 항목 추가, 삭제.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, formValues } from '../utils.js';

export default {
  id: 'checklist', tab: 'more',

  async render() {
    const all = [...store.all('checklist')].sort((a, b) => a.order - b.order);
    const done = all.filter((c) => c.done).length;
    const groups = [...new Set(all.map((c) => c.group))];
    return `${header('체크리스트')}<div class="stack">
      <section class="card"><div class="row sp"><div><div class="tiny muted">${esc(store.trip().cities)}</div><b style="font-size:16px">준비 ${done} / ${all.length}</b></div>
        <span class="big num">${all.length ? Math.round(done / all.length * 100) : 0}%</span></div>
        <div class="bar" style="margin-top:10px"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div></section>
      ${groups.map((g) => { const items = all.filter((c) => c.group === g);
        return `<div class="sec-t"><h3>${esc(g)}</h3><span class="num">${items.filter((x) => x.done).length}/${items.length}</span></div>
        <section class="card" style="padding:4px 14px">${items.map((c) => `<div class="row" style="border-bottom:1px solid var(--line)">
          <button class="ck grow" role="checkbox" aria-checked="${c.done}" data-action="toggle" data-id="${c.id}" style="border-bottom:0"><span class="box">${ic('tick', 'sm')}</span><span class="grow"><span class="tx">${esc(c.text)}</span>${c.note ? `<span class="tiny muted" style="display:block">${esc(c.note)}</span>` : ''}</span></button>
          <button class="xbtn" data-action="remove" data-id="${c.id}" aria-label="삭제">${ic('x', 'sm')}</button></div>`).join('')}</section>`; }).join('')}
      <section class="card"><b class="small">항목 추가</b>
        <form data-form="add" class="stack" style="gap:8px;margin-top:8px">
          <div class="field"><label class="lbl" for="ck-g">목록</label><input class="inp" id="ck-g" name="group" list="ck-groups" placeholder="목록을 고르거나 새로 적기" value="${esc(groups[0] || '')}" required><datalist id="ck-groups">${groups.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></div>
          <div class="field"><label class="lbl" for="ck-t">할 일 / 준비물</label><input class="inp" id="ck-t" name="text" placeholder="예: 보조배터리" required></div>
          <button class="btn" type="submit">${ic('plus', 'sm')}추가</button></form></section>
      <div class="card flat small">${ic('alert', 'sm')} 나라·날씨별 목록 자동 만들기는 이후 단계에서 여행지와 날씨 예보로 채워요.</div></div>`;
  },

  actions: {
    async toggle(el) { const c = store.byId('checklist', el.dataset.id); c.done = !c.done; await store.save('checklist', c); nav.rerender(); },
    async remove(el) { await store.remove('checklist', el.dataset.id); toast('삭제했어요'); nav.rerender(); },
  },
  forms: {
    async add(form) {
      const f = formValues(form);
      const order = Math.max(-1, ...store.all('checklist').map((c) => c.order)) + 1;
      await store.save('checklist', { tripId: store.trip().id, group: f.group.trim(), text: f.text.trim(), note: '', done: false, order });
      toast('추가했어요'); nav.rerender();
    },
  },
};
