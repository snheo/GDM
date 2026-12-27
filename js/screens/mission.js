// 미션 (초안): 전체 달성 현황과 날짜별 미션. 직접 미션을 추가·삭제할 수 있어요.
import { store } from '../store.js';
import { header } from '../components/header.js';
import { fab } from '../components/fab.js';
import { ic } from '../icons.js';
import { regionFilter } from '../components/regionFilter.js';
import { missionBlock, missionActions } from '../components/missionBlock.js';
import { missionsOf, addMission } from '../lib/missions.js';
import { tripPhase } from '../config.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow, formValues } from '../utils.js';

function openAddForm() {
  const trip = store.trip(), today = tripPhase(trip).dayNo, area = regionFilter('mission');
  const days = trip.days.filter((d) => area.hasDate(d.date));
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">미션 추가</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="add" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="ms-d">날짜</label><select class="inp" id="ms-d" name="day">${days.map((d) => `<option value="${d.n}" ${d.n === today ? 'selected' : ''}>Day ${d.n} · ${md(d.date)}(${dow(d.date)}) · ${esc(d.city)}</option>`).join('')}</select></div>
      <div class="field"><label class="lbl" for="ms-t">미션</label><input class="inp" id="ms-t" name="text" placeholder="예: 편지 쓰기" required></div>
      <button class="btn block" type="submit">추가</button></form>`, {
    forms: { async add(form) {
      const f = formValues(form), text = f.text.trim();
      if (!text) return;
      await addMission(Number(f.day), text);
      sheet.close(); toast('미션을 추가했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'mission', tab: 'more',

  async render() {
    const trip = store.trip(), area = regionFilter('mission'), today = tripPhase(trip).dayNo;
    const days = trip.days.filter((d) => area.hasDate(d.date));
    const all = days.flatMap(missionsOf), done = all.filter((m) => m.done).length;
    const perfect = days.filter((d) => { const l = missionsOf(d); return l.length && l.every((m) => m.done); }).length;
    return `${header('미션', { right: area.select })}<div class="stack" style="padding-bottom:64px">
      <section class="card"><div class="row sp"><div><div class="tiny muted">${esc(area.name || '전체')} 달성</div><div class="big num">${done} / ${all.length}</div></div>
        <div style="text-align:right"><div class="tiny muted">모두 해낸 날</div><div class="big num">${perfect}일</div></div></div>
        <div class="bar" style="margin-top:10px"><i style="width:${all.length ? done / all.length * 100 : 0}%;background:var(--ok)"></i></div></section>
      ${days.map((d) => `<section class="card"><div class="tiny muted">Day ${d.n} · ${md(d.date)}(${dow(d.date)}) · ${esc(d.city)}${d.n === today ? ' · 오늘' : ''}</div>
        <b class="small" style="display:block;margin:2px 0 4px">${esc(d.title)}</b>
        ${missionBlock(d, { title: '미션', editable: true })}</section>`).join('')}
    </div>${fab('미션 추가')}`;
  },

  changes: { area(el) { ui.filter.mission = el.value; nav.rerender(); } },
  actions: { ...missionActions, add() { openAddForm(); } },
};
