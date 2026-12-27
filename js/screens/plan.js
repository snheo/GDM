// 여행 계획 입력: 기본 정보, 한 줄로 추가, 메모 붙여넣기, 하루 관리
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { addPlan, dayPlans } from '../lib/plans.js';
import { parseLine, parseText } from '../lib/parse.js';
import { esc, addDays, md, dow, formValues } from '../utils.js';
import { openRangePicker, rangeText } from '../components/rangePicker.js';
import { setRange } from '../lib/tripdays.js';
import { initUiState } from '../lib/uistate.js';

const COLORS = ['#E0A030', '#4C8EF0', '#C0558A', '#2A9D8F', '#8E6BD8', '#E76F51'];
const SAMPLE = `Day 3
오사카성 아침에
12:00 쿠로몬 시장 점심
오후 츠텐카쿠 구경
우메다 야경
Day 4
나라 사슴 공원`;

function openDayForm(n) {
  const trip = store.trip(), d = trip.days.find((x) => x.n === n);
  let confirm = false;
  const canDelete = trip.days.length > 1 && n === trip.days[trip.days.length - 1].n && dayPlans(n).length === 0;
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">Day ${n} 수정</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="df-city">도시</label><input class="inp" id="df-city" name="city" value="${esc(d.city)}"></div>
      <div class="field"><label class="lbl" for="df-title">하루 제목</label><input class="inp" id="df-title" name="title" value="${esc(d.title)}" placeholder="예: 교토 단풍 투어"></div>
      <button class="btn block" type="submit">저장</button>
      ${canDelete ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">이 날 삭제</span></button>` : '<div class="tiny muted">일정이 있는 날이나 중간 날짜는 삭제할 수 없어요.</div>'}</form>`, {
    forms: { async save(form) { const f = formValues(form); d.city = f.city.trim(); d.title = f.title.trim(); await store.save('trips', trip); sheet.close(); toast('저장했어요'); nav.rerender(); } },
    actions: { async delete() {
      if (!confirm) { confirm = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      trip.days = trip.days.filter((x) => x.n !== n); trip.end = trip.days[trip.days.length - 1].date; await store.save('trips', trip);
      if (ui.day > trip.days.length) ui.day = trip.days.length;
      sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'plan', tab: 'more',

  async render() {
    const trip = store.trip();
    return `${header('여행 계획 입력')}<div class="stack">
      <section class="card"><b class="small">기본 정보</b>
        <form data-form="trip" class="stack" style="gap:8px;margin-top:8px">
          <div class="field"><label class="lbl" for="tp-n">여행 이름</label><input class="inp" id="tp-n" name="name" value="${esc(trip.name)}"></div>
          <div class="field"><span class="lbl">날짜</span><input type="hidden" name="start" value="${trip.start}"><input type="hidden" name="end" value="${trip.end}">
            <button class="inp row" type="button" data-action="range" aria-haspopup="dialog" style="gap:8px;text-align:left">${ic('cal', 'sm')}<span class="grow num">${rangeText(trip.start, trip.end)}</span>${ic('chev', 'sm')}</button></div>
          <div class="field"><label class="lbl" for="tp-c">여행지</label><input class="inp" id="tp-c" name="cities" value="${esc(trip.cities)}"></div>
          <div class="field"><label class="lbl" for="tp-m">함께하는 사람 (쉼표로)</label><input class="inp" id="tp-m" name="members" value="${esc(trip.members.map((m) => m.name).join(', '))}"></div>
          <button class="btn" type="submit">기본 정보 저장</button></form></section>

      <section class="card"><b class="small">한 줄로 일정 추가</b><div class="tiny muted">시간(예: 14:00)을 같이 적으면 시간으로 보여주고, 종류는 글에서 짐작해요. 맨 끝에 등록돼요.</div>
        <form data-form="quick" class="stack" style="gap:8px;margin-top:8px">
          <div class="row" style="gap:8px"><div class="field" style="width:118px"><label class="lbl" for="qd">날짜</label><select class="inp" id="qd" name="day">${trip.days.map((d) => `<option value="${d.n}" ${d.n === ui.day ? 'selected' : ''}>Day ${d.n} · ${md(d.date)}</option>`).join('')}</select></div>
            <div class="field grow"><label class="lbl" for="qt">일정</label><input class="inp" id="qt" name="text" placeholder="예: 점심 우동 먹기" required></div></div>
          <button class="btn" type="submit">${ic('plus', 'sm')}타임라인에 추가</button></form></section>

      <section class="card"><b class="small">메모 붙여넣기로 한 번에</b><div class="tiny muted">줄마다 일정 하나. "Day 2" 또는 "2일차" 줄을 쓰면 그 아래부터 그날 일정이에요.</div>
        <form data-form="paste" class="stack" style="gap:8px;margin-top:8px">
          <label class="lbl" for="pt" style="margin:0">메모</label><textarea class="inp" id="pt" name="text" rows="6" placeholder="${esc(SAMPLE)}"></textarea>
          <div class="row" style="gap:8px"><button class="btn sm line" type="button" data-action="sample">예시 넣기</button><button class="btn sm grow" type="submit">일정으로 바꾸기</button></div></form></section>

      <div class="sec-t"><h3>하루 관리</h3><span>${trip.days.length}일</span></div>
      <section class="card" style="padding:4px 14px">${trip.days.map((d) => `<div class="ex"><span class="num small" style="width:62px">Day ${d.n}</span><div class="grow"><b class="small">${esc(d.city || '도시 없음')} · ${esc(d.title || '제목 없음')}</b><div class="tiny muted">${md(d.date)}(${dow(d.date)}) · ${dayPlans(d.n).length}곳</div></div>
        <button class="xbtn" data-action="day" data-n="${d.n}" aria-label="Day ${d.n} 수정">${ic('pen', 'sm')}</button></div>`).join('')}
        <div style="padding:10px 0"><button class="btn sm soft" data-action="add-day">${ic('plus', 'sm')}하루 추가</button></div></section></div>`;
  },

  actions: {
    sample() { document.getElementById('pt').value = SAMPLE; },
    day(el) { openDayForm(Number(el.dataset.n)); },
    range(el) {
      const form = el.closest('form');
      openRangePicker({ start: form.elements.start.value, end: form.elements.end.value, onApply(start, end) {
        form.elements.start.value = start; form.elements.end.value = end;
        form.requestSubmit(); // 적어 둔 다른 기본 정보도 함께 저장해요
      } });
    },
    async 'add-day'() {
      const trip = store.trip();
      setRange(trip, trip.start, addDays(trip.end, 1));
      await store.save('trips', trip); toast(`Day ${trip.days.length} 을 추가했어요`); nav.rerender();
    },
  },

  forms: {
    async trip(form) {
      const f = formValues(form), trip = store.trip();
      trip.name = f.name.trim() || trip.name; trip.cities = f.cities.trim();
      const names = f.members.split(',').map((s) => s.trim()).filter(Boolean);
      if (names.length) trip.members = names.map((n, i) => ({ name: n, color: trip.members.find((m) => m.name === n)?.color || COLORS[i % COLORS.length] }));
      const moved = f.start !== trip.start || f.end !== trip.end;
      if (moved) setRange(trip, f.start, f.end);
      await store.save('trips', trip);
      if (moved) initUiState(); // 보고 있던 날짜를 새 기간에 맞춰요
      toast('기본 정보를 저장했어요'); nav.rerender();
    },
    async quick(form) {
      const f = formValues(form), p = parseLine(f.text);
      await addPlan({ day: Number(f.day), name: p.name, kind: p.kind, time: p.time });
      ui.day = Number(f.day); nav.go('timeline'); toast(`Day ${f.day} 맨 끝에 추가했어요`);
    },
    async paste(form) {
      const text = formValues(form).text;
      const items = parseText(text, ui.day).filter((it) => store.trip().days.some((d) => d.n === it.day));
      if (!items.length) { toast('일정으로 바꿀 줄이 없어요'); return; }
      for (const it of items) await addPlan({ day: it.day, name: it.name, kind: it.kind, time: it.time });
      ui.day = items[0].day; nav.go('timeline'); toast(`일정 ${items.length}개를 추가했어요`);
    },
  },
};
