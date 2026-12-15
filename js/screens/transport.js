// 교통 화면: 비행기·기차 시간표(티켓 카드), 이동 경로 추천
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow, formValues } from '../utils.js';

const KIND = [{ key: 'plane', label: '비행기' }, { key: 'train', label: '기차' }, { key: 'bus', label: '버스' }, { key: 'ship', label: '배' }];

function ticket(t) {
  return `<div class="ticket"><div class="top"><span class="row" style="gap:6px">${ic(t.kind === 'plane' ? 'plane' : 'train', 'sm')}${esc(t.title)}</span>
    <span class="row" style="gap:6px">${md(t.date)}(${dow(t.date)})<button class="xbtn" data-action="edit" data-id="${t.id}" aria-label="수정">${ic('pen', 'sm')}</button></span></div>
    <div class="mid"><div><div class="tm num">${esc(t.depTime)}</div><div class="pl">${esc(t.depPlace)}</div></div>
      <div class="arrow">${ic('chev', 'sm')}<span>${esc(t.dur)}</span></div>
      <div><div class="tm num">${esc(t.arrTime)}</div><div class="pl">${esc(t.arrPlace)}</div></div></div>
    <div class="bot"><span>${esc(t.memo1 || '')}</span><span>${esc(t.memo2 || '')}</span></div></div>`;
}

function openForm(id) {
  const t = id ? store.byId('transports', id) : { kind: 'train', title: '', date: store.trip().start, depTime: '', depPlace: '', arrTime: '', arrPlace: '', dur: '', memo1: '', memo2: '' };
  const f = (name, label, type = 'text', ph = '') => `<div class="field"><label class="lbl" for="tf-${name}">${label}</label><input class="inp" id="tf-${name}" name="${name}" type="${type}" value="${esc(t[name] ?? '')}" placeholder="${ph}"></div>`;
  let confirm = false;
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${id ? '교통 수정' : '교통 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      <div class="field"><span class="lbl">종류</span><div class="rchips">${KIND.map((k) => `<label class="rchip"><input type="radio" name="kind" value="${k.key}" ${k.key === t.kind ? 'checked' : ''}><span>${k.label}</span></label>`).join('')}</div></div>
      ${f('title', '이름', 'text', '예: KE723, 라피트')}${f('date', '날짜', 'date')}
      <div class="grid2">${f('depTime', '출발 시각', 'time')}${f('arrTime', '도착 시각', 'time')}</div>
      <div class="grid2">${f('depPlace', '출발지')}${f('arrPlace', '도착지')}</div>
      ${f('dur', '소요 시간', 'text', '예: 1시간 55분')}${f('memo1', '메모 1', 'text', '좌석, 요금 등')}${f('memo2', '메모 2', 'text', '예약번호 등')}
      <button class="btn block" type="submit">저장</button>
      ${id ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button>` : ''}
    </form>`, {
    forms: { async save(form) {
      const v = formValues(form);
      if (!v.title.trim()) { toast('이름을 입력해 주세요'); return; }
      await store.save('transports', { ...(t.id ? t : { tripId: store.trip().id }), ...v });
      sheet.close(); toast('저장했어요'); nav.rerender();
    } },
    actions: { async delete() {
      if (!confirm) { confirm = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      await store.remove('transports', t.id); sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'transport', tab: 'more',

  async render() {
    const list = [...store.all('transports')].sort((a, b) => (a.date + a.depTime).localeCompare(b.date + b.depTime));
    return `${header('교통', { right: `<button class="act" data-action="add">${ic('plus', 'sm')}추가</button>` })}<div class="stack">
      <div class="sec-t"><h3>비행기 · 기차 시간표</h3><span>${list.length}건 · 오프라인 저장</span></div>
      ${list.length ? list.map(ticket).join('') : '<div class="card flat small muted">아직 교통편이 없어요. 오른쪽 위 추가 버튼으로 적어 보세요.</div>'}
      <button class="btn block" data-go="map">${ic('map', 'sm')}지도에서 경로 보기</button>
      <div class="tiny muted">공항·역 이동 방법(경로 추천)은 이후 단계에서 연결해요. 지금은 일정 카드의 길 안내 버튼(구글맵·네이버지도)을 써요.</div></div>`;
  },

  actions: { add() { openForm(null); }, edit(el) { openForm(el.dataset.id); } },
};
