// 체크리스트: 서류 / 나라별 / 날씨별 준비물. 체크, 항목 추가, 삭제.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { fab } from '../components/fab.js';
import { regionFilter } from '../components/regionFilter.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, formValues } from '../utils.js';

function openAddForm() {
  const area = regionFilter('checklist');
  const groups = [...new Set([...store.all('checklist')].sort((a, b) => a.order - b.order).map((c) => c.group))];
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">항목 추가</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="add" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="ck-g">목록</label><input class="inp" id="ck-g" name="group" list="ck-groups" placeholder="목록을 고르거나 새로 적기" value="${esc(groups[0] || '')}" required><datalist id="ck-groups">${groups.map((g) => `<option value="${esc(g)}">`).join('')}</datalist></div>
      ${area.regions.length > 1 ? `<div class="field"><label class="lbl" for="ck-a">지역</label><select class="inp" id="ck-a" name="area"><option value="">공통</option>${area.regions.map((r) => `<option ${r.name === area.name ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label class="lbl" for="ck-t">할 일 / 준비물</label><input class="inp" id="ck-t" name="text" placeholder="예: 보조배터리" required></div>
      <button class="btn block" type="submit">추가</button></form>`, {
    forms: { async add(form) {
      const f = formValues(form);
      const order = Math.max(-1, ...store.all('checklist').map((c) => c.order)) + 1;
      await store.save('checklist', { tripId: store.trip().id, group: f.group.trim(), text: f.text.trim(), note: '', done: false, order, area: f.area || '' });
      sheet.close(); toast('추가했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'checklist', tab: 'more',

  async render() {
    const area = regionFilter('checklist'); // 지역 표시가 없는 항목(서류 등)은 어느 지역에서나 보여요
    const all = store.all('checklist').filter((c) => !area.name || !c.area || c.area === area.name).sort((a, b) => a.order - b.order);
    const done = all.filter((c) => c.done).length;
    const groups = [...new Set(all.map((c) => c.group))];
    return `${header('체크리스트', { right: area.select })}<div class="stack" style="padding-bottom:64px">
      <section class="card"><div class="row sp"><div><div class="tiny muted">${esc(area.name || store.trip().cities)}</div><b style="font-size:16px">준비 ${done} / ${all.length}</b></div>
        <span class="big num">${all.length ? Math.round(done / all.length * 100) : 0}%</span></div>
        <div class="bar" style="margin-top:10px"><i style="width:${all.length ? done / all.length * 100 : 0}%"></i></div></section>
      ${groups.map((g) => { const items = all.filter((c) => c.group === g);
        return `<div class="sec-t"><h3>${esc(g)}</h3><span class="num">${items.filter((x) => x.done).length}/${items.length}</span></div>
        <section class="card" style="padding:4px 14px">${items.map((c) => `<div class="row" style="border-bottom:1px solid var(--line)">
          <button class="ck grow" role="checkbox" aria-checked="${c.done}" data-action="toggle" data-id="${c.id}" style="border-bottom:0"><span class="box">${ic('tick', 'sm')}</span><span class="grow"><span class="tx">${esc(c.text)}</span>${c.note ? `<span class="tiny muted" style="display:block">${esc(c.note)}</span>` : ''}</span></button>
          <button class="xbtn" data-action="remove" data-id="${c.id}" aria-label="삭제">${ic('x', 'sm')}</button></div>`).join('')}</section>`; }).join('')}
      <div class="card flat small">${ic('alert', 'sm')} 나라·날씨별 목록 자동 만들기는 이후 단계에서 여행지와 날씨 예보로 채워요.</div></div>${fab('항목 추가')}`;
  },

  changes: { area(el) { ui.filter.checklist = el.value; nav.rerender(); } },

  actions: {
    add() { openAddForm(); },
    async toggle(el) { const c = store.byId('checklist', el.dataset.id); c.done = !c.done; await store.save('checklist', c); nav.rerender(); },
    async remove(el) { await store.remove('checklist', el.dataset.id); toast('삭제했어요'); nav.rerender(); },
  },
};
