// 일정 카드를 추가/수정하는 하단 시트. 일정 타임라인에서 써요.
// 시간은 선택이고 글자 그대로 적어요 ("14:00", "밤", "저녁"). 순서는 등록한 순서이고, 새 일정은 그날 맨 끝에 들어가요.
// "장소"는 지도 아이콘을 눌렀을 때 구글 지도에서 찾는 말이에요.
import { store } from '../store.js';
import { KINDS, STARS } from '../config.js';
import { ic } from '../icons.js';
import { esc, md, dow, formValues } from '../utils.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { addPlan, updatePlan, removePlan } from '../lib/plans.js';

const radio = (name, items, current) => `<div class="rchips">${items.map((it) =>
  `<label class="rchip"><input type="radio" name="${name}" value="${it.key}" ${it.key === current ? 'checked' : ''}><span>${it.label}</span></label>`).join('')}</div>`;

// preset 은 새 일정에 미리 채워 둘 값이에요 (추천에서 넣을 때)
export function openPlanSheet({ id = null, day = ui.day, preset = {} } = {}) {
  const p = id ? store.byId('plans', id) : null;
  const v = p || { day, name: '', kind: 'sight', time: '', memo: '', q: '', star: '', ...preset };
  const days = store.trip().days;
  let confirmDelete = false;

  const html = `
    <div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${p ? '일정 수정' : '일정 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:12px">
      <div class="field"><label class="lbl" for="pf-name">이름</label><input class="inp" id="pf-name" name="name" value="${esc(v.name)}" placeholder="예: 시장 구경" required></div>
      <div class="field"><label class="lbl" for="pf-day">날짜</label><select class="inp" id="pf-day" name="day">${days.map((d) => `<option value="${d.n}" ${d.n === v.day ? 'selected' : ''}>Day ${d.n} · ${md(d.date)}(${dow(d.date)}) · ${esc(d.city)}</option>`).join('')}</select></div>
      <div class="field"><label class="lbl" for="pf-time">시간 (선택)</label><input class="inp" id="pf-time" name="time" value="${esc(v.time)}" placeholder="예: 14:00 / 밤 / 오전" maxlength="20"></div>
      <div class="field"><label class="lbl" for="pf-q">장소</label><input class="inp" id="pf-q" name="q" value="${esc(v.q)}" placeholder="장소 이름이나 주소 (구글 지도에서 찾아요)"></div>
      <div class="field"><span class="lbl">종류</span>${radio('kind', KINDS, v.kind)}</div>
      <div class="field"><span class="lbl">중요도</span>${radio('star', STARS, v.star === 'must' ? 'must' : '')}</div>
      <div class="field"><label class="lbl" for="pf-memo">메모</label><textarea class="inp" id="pf-memo" name="memo" placeholder="좋은 자리, 영업시간, 예약 정보 등">${esc(v.memo)}</textarea></div>
      <button class="btn block" type="submit">${p ? '저장' : '추가'}</button>
      ${p ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button>` : ''}
    </form>`;

  sheet.open(html, {
    forms: {
      async save(form) {
        const f = formValues(form);
        const data = { name: f.name.trim(), time: f.time.trim(), kind: f.kind, star: f.star || '', memo: f.memo.trim(), q: f.q.trim(), day: Number(f.day) };
        if (!data.name) { toast('이름을 입력해 주세요'); return; }
        // 장소를 바꾸면 예전 지도 좌표는 더 이상 맞지 않아요
        if (p && data.q !== p.q) Object.assign(data, { lat: undefined, lon: undefined });
        if (p) await updatePlan(p.id, data); else await addPlan(data);
        sheet.close(); ui.day = data.day; toast(p ? '저장했어요' : '일정에 추가했어요'); nav.rerender();
      },
    },
    actions: {
      async delete() {
        if (!confirmDelete) { confirmDelete = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
        await removePlan(p.id); sheet.close(); toast('삭제했어요'); nav.rerender();
      },
    },
  });
}
