// 일정 카드를 추가/수정하는 하단 시트. 일정 타임라인에서 써요.
// 시간은 선택이고 글자 그대로 적어요 ("14:00", "밤", "저녁"). 순서는 등록한 순서이고, 새 일정은 기본으로 맨 끝에 들어가요.
import { store } from '../store.js';
import { KINDS, RES, STARS } from '../config.js';
import { ic } from '../icons.js';
import { esc, formValues } from '../utils.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { addPlan, updatePlan, removePlan, movePlan, dayPlans } from '../lib/plans.js';
import { navButtons } from '../lib/links.js';

const radio = (name, items, current) => `<div class="rchips">${items.map((it) =>
  `<label class="rchip"><input type="radio" name="${name}" value="${it.key}" ${it.key === current ? 'checked' : ''}><span>${it.label}</span></label>`).join('')}</div>`;

export function openPlanSheet({ id = null, day = ui.day } = {}) {
  const p = id ? store.byId('plans', id) : null;
  const v = p || { day, name: '', kind: 'sight', time: '', memo: '', q: '', res: '', star: '' };
  const days = store.trip().days;
  const others = dayPlans(v.day).filter((x) => x.id !== id);
  let confirmDelete = false;

  const html = `
    <div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${p ? '일정 수정' : '일정 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:12px">
      <div class="field"><label class="lbl" for="pf-name">이름</label><input class="inp" id="pf-name" name="name" value="${esc(v.name)}" placeholder="예: 기요미즈데라" required></div>
      <div class="field"><label class="lbl" for="pf-time">시간 (선택)</label><input class="inp" id="pf-time" name="time" value="${esc(v.time)}" placeholder="예: 14:00 / 밤 / 오전" maxlength="20"></div>
      <div class="field"><span class="lbl">종류</span>${radio('kind', KINDS, v.kind)}</div>
      <div class="field"><span class="lbl">예약 상태</span>${radio('res', RES, v.res)}</div>
      <div class="field"><span class="lbl">중요도</span>${radio('star', STARS, v.star)}</div>
      <div class="field"><label class="lbl" for="pf-memo">메모</label><textarea class="inp" id="pf-memo" name="memo" placeholder="좋은 자리, 영업시간, 예약 정보 등">${esc(v.memo)}</textarea></div>
      <div class="field"><label class="lbl" for="pf-q">길 안내 검색어</label><input class="inp" id="pf-q" name="q" value="${esc(v.q)}" placeholder="장소 이름이나 주소"></div>
      ${p
        ? `<div class="field"><label class="lbl" for="pf-day">날짜 <span class="muted">(바꾸면 그날의 맨 끝으로 가요)</span></label><select class="inp" id="pf-day" name="day">${days.map((d) => `<option value="${d.n}" ${d.n === v.day ? 'selected' : ''}>Day ${d.n} · ${esc(d.city)}</option>`).join('')}</select></div>`
        : `<input type="hidden" name="day" value="${v.day}">
           <div class="field"><label class="lbl" for="pf-after">어디에 넣을까요?</label><select class="inp" id="pf-after" name="after"><option value="">맨 끝에</option>${others.map((x) => `<option value="${x.id}">${esc(x.name)} 다음에</option>`).join('')}</select></div>`}
      <button class="btn block" type="submit">${p ? '저장' : '추가'}</button>
    </form>
    ${p ? `<hr class="dash">
      <div class="row" style="gap:8px;flex-wrap:wrap">
        <button class="btn sm line" data-action="move" data-dir="-1">${ic('up', 'sm')}위로</button>
        <button class="btn sm line" data-action="move" data-dir="1">${ic('down', 'sm')}아래로</button>
        ${navButtons(p.q)}
        <button class="btn sm danger" data-action="delete" style="margin-left:auto">${ic('trash', 'sm')}<span id="del-label">삭제</span></button>
      </div>` : ''}`;

  sheet.open(html, {
    forms: {
      async save(form) {
        const f = formValues(form);
        const data = { name: f.name.trim(), time: f.time.trim(), kind: f.kind, res: f.res || '', star: f.star || '', memo: f.memo.trim(), q: f.q.trim(), day: Number(f.day) };
        if (!data.name) { toast('이름을 입력해 주세요'); return; }
        if (p) await updatePlan(p.id, data); else await addPlan(data, f.after || '');
        sheet.close(); ui.day = data.day; toast(p ? '저장했어요' : '일정에 추가했어요'); nav.rerender();
      },
    },
    actions: {
      async move(el) { await movePlan(p.id, Number(el.dataset.dir)); sheet.close(); nav.rerender(); },
      async delete() {
        if (!confirmDelete) { confirmDelete = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
        await removePlan(p.id); sheet.close(); toast('삭제했어요'); nav.rerender();
      },
    },
  });
}
