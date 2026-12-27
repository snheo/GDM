// 달력에서 시작일과 종료일을 한 번에 고르는 창. 첫 번째로 누르면 시작일, 두 번째가 종료일이에요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { md, dow } from '../utils.js';
import { dayCount, MAX_DAYS } from '../lib/tripdays.js';

export const rangeText = (start, end) => `${start.slice(0, 4)}.${md(start)}(${dow(start)}) ~ ${end.slice(0, 4) === start.slice(0, 4) ? '' : end.slice(0, 4) + '.'}${md(end)}(${dow(end)}) · ${dayCount(start, end)}일`;

export function openRangePicker({ start, end, onApply }) {
  let a = start, b = end, month = start.slice(0, 7);

  // 바꾸면 어떻게 되는지 미리 알려줘요
  const notes = () => {
    if (!b) return '종료일을 눌러 주세요.';
    const trip = store.trip(), len = dayCount(a, b);
    const hidden = store.all('plans').filter((p) => p.day > len && p.day <= trip.days.length).length;
    return [a !== start ? '시작일을 바꾸면 일정은 Day 순서대로 함께 옮겨져요.' : '',
      hidden ? `빠지는 날의 일정 ${hidden}개는 지우지 않고 숨겨 둬요. 기간을 다시 늘리면 보여요.` : ''].filter(Boolean).join('<br>');
  };

  const paint = () => {
    const [y, m] = month.split('-').map(Number);
    const first = new Date(y, m - 1, 1).getDay(), count = new Date(y, m, 0).getDate();
    const cells = Array.from({ length: first }, () => '<span></span>');
    for (let d = 1; d <= count; d++) {
      const date = `${month}-${String(d).padStart(2, '0')}`;
      const edge = date === a || date === b, inside = b && date > a && date < b;
      cells.push(`<button class="cal-day ${inside ? 'inrange' : ''}" data-action="day" data-date="${date}" aria-pressed="${edge}" aria-label="${m}월 ${d}일"><span>${d}</span></button>`);
    }
    document.getElementById('rp').innerHTML = `<div class="row sp"><button class="xbtn" data-action="month" data-step="-1" aria-label="이전 달">${ic('back', 'sm')}</button>
        <b class="small">${y}년 ${m}월</b><button class="xbtn" data-action="month" data-step="1" aria-label="다음 달">${ic('chev', 'sm')}</button></div>
      <div class="cal-grid">${['일', '월', '화', '수', '목', '금', '토'].map((w) => `<span class="cal-w">${w}</span>`).join('')}${cells.join('')}</div>
      <div class="small num" style="margin-top:10px;text-align:center"><b>${b ? rangeText(a, b) : `${md(a)}(${dow(a)}) ~ ?`}</b></div>
      <div class="tiny muted" style="margin-top:4px;text-align:center">${notes()}</div>
      <button class="btn block" data-action="apply" style="margin-top:10px" ${b ? '' : 'disabled'}>이 날짜로 저장</button>`;
  };

  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">날짜 선택</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="cal" id="rp"></div>`, {
    mount: paint,
    actions: {
      day(el) {
        const date = el.dataset.date;
        if (b || date < a) { a = date; b = null; }
        else if (dayCount(a, date) > MAX_DAYS) toast(`${MAX_DAYS}일까지 고를 수 있어요`);
        else b = date;
        paint();
      },
      month(el) {
        const [y, m] = month.split('-').map(Number), t = new Date(y, m - 1 + Number(el.dataset.step), 1);
        month = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}`;
        paint();
      },
      apply() { if (b) { sheet.close(); onApply(a, b); } },
    },
  });
}
