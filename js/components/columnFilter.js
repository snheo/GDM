// 엑셀처럼 한 열의 값을 체크해서 거르는 창. 지출 표와 추천 표가 같이 써요.
import { ic } from '../icons.js';
import { sheet } from '../ui.js';
import { esc } from '../utils.js';

export const filterHead = (key, label, on) => `<button class="fh${on ? ' on' : ''}" data-action="filter" data-col="${key}" aria-label="${label} 필터${on ? ' (적용 중)' : ''}">${label}${ic('funnel')}</button>`;

// values: 고를 수 있는 값, off: 체크를 뺀 값(Set). apply 는 새 Set 을 받아요.
export function openColumnFilter({ label, values, off, show = (v) => v, note = () => '', apply }) {
  const setAll = (el, on) => el.closest('form').querySelectorAll('input[name="v"]').forEach((i) => { i.checked = on; });
  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${label} 필터</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="apply">
      <div class="row" style="gap:8px"><button class="btn sm line" type="button" data-action="all">모두 선택</button><button class="btn sm line" type="button" data-action="none">모두 해제</button></div>
      <div style="margin:6px 0 12px">${values.map((v) => `<label class="optrow"><input type="checkbox" name="v" value="${esc(v)}" ${off.has(v) ? '' : 'checked'}><span class="grow">${esc(show(v))}</span><span class="tiny muted num">${note(v)}</span></label>`).join('')}</div>
      <button class="btn block" type="submit">적용</button></form>`, {
    actions: { all(el) { setAll(el, true); }, none(el) { setAll(el, false); } },
    forms: { apply(form) {
      const on = new FormData(form).getAll('v');
      sheet.close();
      apply(new Set(values.filter((v) => !on.includes(v))));
    } },
  });
}
