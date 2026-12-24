// 숙소 화면: 숙소가 여러 곳이면 칩으로 고르고, 체크인/체크아웃, 위치, 정보(복사 버튼), 수정, 추가
import { store } from '../store.js';
import { ic } from '../icons.js';
import { pinMap } from '../map/mapview.js';
import { canUseGmaps, showMap } from '../map/gmap.js';
import { mapKeyNote, openMapKey } from '../components/mapKey.js';
import { navButtons } from '../lib/links.js';
import { header } from '../components/header.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { getNow } from '../config.js';
import { esc, md, dow, copyText, formValues } from '../utils.js';

const splitDT = (s) => { const [d, t] = (s || '').split(' '); return { d: d || '', t: t || '' }; };
const sorted = () => [...store.all('stays')].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
const copyBtn = (text) => text ? `<button class="xbtn" data-action="copy" data-text="${esc(text)}" aria-label="복사" style="display:inline-grid;vertical-align:middle">${ic('copy', 'sm')}</button>` : '';
let sel = null; // 보고 있는 숙소 id

function openForm(s) {
  const isNew = !s;
  const v = s || { name: '', city: '', checkIn: `${store.trip().start} 15:00`, checkOut: `${store.trip().start} 11:00`, address: '', phone: '', wifi: '', breakfast: '', ref: '', note: '', q: '' };
  const ci = splitDT(v.checkIn), co = splitDT(v.checkOut);
  const f = (name, label, val, type = 'text') => `<div class="field"><label class="lbl" for="sf-${name}">${label}</label><input class="inp" id="sf-${name}" name="${name}" type="${type}" value="${esc(val ?? '')}"></div>`;
  let confirm = false;
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${isNew ? '숙소 추가' : '숙소 정보 수정'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      ${f('name', '숙소 이름', v.name)}${f('city', '도시', v.city)}
      <div class="grid2">${f('ciD', '체크인 날짜', ci.d, 'date')}${f('ciT', '체크인 시각', ci.t, 'time')}</div>
      <div class="grid2">${f('coD', '체크아웃 날짜', co.d, 'date')}${f('coT', '체크아웃 시각', co.t, 'time')}</div>
      ${f('address', '주소', v.address)}${f('phone', '전화', v.phone)}${f('wifi', 'Wi-Fi', v.wifi)}${f('breakfast', '조식', v.breakfast)}${f('ref', '예약번호', v.ref)}${f('note', '메모', v.note)}${f('q', '길 안내 검색어', v.q)}
      <button class="btn block" type="submit">저장</button>
      ${isNew ? '' : `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">숙소 삭제</span></button>`}</form>`, {
    forms: { async save(form) {
      const x = formValues(form);
      if (!x.name.trim()) { toast('숙소 이름을 입력해 주세요'); return; }
      const nights = Math.max(0, Math.round((new Date(x.coD) - new Date(x.ciD)) / 86400000)) || 0;
      const row = { ...(s || { tripId: store.trip().id }), name: x.name.trim(), city: x.city.trim(), checkIn: `${x.ciD} ${x.ciT}`, checkOut: `${x.coD} ${x.coT}`, nights, address: x.address, phone: x.phone, wifi: x.wifi, breakfast: x.breakfast, ref: x.ref, note: x.note, q: x.q || x.address };
      const saved = await store.save('stays', row); sel = saved.id; sheet.close(); toast('저장했어요'); nav.rerender();
    } },
    actions: { async delete() {
      if (!confirm) { confirm = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      await store.remove('stays', s.id); sel = null; sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'stay', tab: 'more',

  async render() {
    const list = sorted();
    const addBtn = `<button class="act" data-action="add">${ic('plus', 'sm')}추가</button>`;
    if (!list.length) return `${header('숙소', { right: addBtn })}<div class="card flat small muted" style="text-align:center;padding:24px">아직 숙소가 없어요. 추가 버튼으로 적어 보세요.</div>`;
    // 처음 열 때: 오늘 머무는 숙소 → 없으면 첫 숙소
    if (!sel || !list.some((x) => x.id === sel)) {
      const today = getNow().date;
      sel = (list.find((x) => splitDT(x.checkIn).d <= today && today < splitDT(x.checkOut).d) || list[0]).id;
    }
    const s = list.find((x) => x.id === sel), ci = splitDT(s.checkIn), co = splitDT(s.checkOut);
    const rows = [['주소', s.address, true], ['전화', s.phone, true], ['조식', s.breakfast], ['Wi-Fi', s.wifi, true], ['예약번호', s.ref, true]].filter((r) => r[1]);
    return `${header('숙소', { right: addBtn })}<div class="stack">
      ${list.length > 1 ? `<div class="chips">${list.map((x) => `<button class="chip" data-action="pick" data-id="${x.id}" aria-current="${x.id === sel}">${esc(x.city || x.name)}</button>`).join('')}</div>` : ''}
      <section class="card"><div class="row"><span class="ibox">${ic('bed')}</span><div class="grow"><b style="font-size:16px">${esc(s.name)}</b><div class="tiny muted">${esc(s.note || '')}</div></div>${s.nights ? `<span class="pill">${s.nights}박</span>` : ''}</div></section>
      <div class="grid2">
        <div class="card"><div class="tiny muted">체크인</div><div class="big num">${esc(ci.t)}</div><div class="tiny muted">${ci.d ? `${md(ci.d)}(${dow(ci.d)})` : ''}</div></div>
        <div class="card"><div class="tiny muted">체크아웃</div><div class="big num">${esc(co.t)}</div><div class="tiny muted">${co.d ? `${md(co.d)}(${dow(co.d)})` : ''}</div></div></div>
      ${s.lat == null ? '' : canUseGmaps() ? '<div class="mapbox gmap low" data-gmap></div>' : `<div class="mapbox">${pinMap(100, 100, '숙소 주변 지도 (예시)')}<span class="maptag">숙소 위치 · 예시 지도</span></div>${mapKeyNote()}`}
      <div class="row" style="gap:8px;flex-wrap:wrap">${navButtons(s.q || s.address)}</div>
      <section class="card"><dl class="kv">${rows.map(([k, v, c]) => `<dt>${k}</dt><dd ${k === '전화' || k === 'Wi-Fi' || k === '예약번호' ? 'class="mono"' : ''}>${esc(v)} ${c ? copyBtn(v) : ''}</dd>`).join('')}</dl>
        <button class="btn sm line" data-action="edit" style="margin-top:10px">${ic('pen', 'sm')}정보 수정</button></section>
      <button class="btn line block" data-go="vault">${ic('folder', 'sm')}예약 보관함 열기</button></div>`;
  },

  mount(el) {
    const slot = el.querySelector('[data-gmap]');
    if (slot) showMap(slot, { view: `stay-${sel}`, stays: [store.byId('stays', sel)] });
  },

  actions: {
    gkey() { openMapKey(); },
    pick(el) { sel = el.dataset.id; nav.rerender(); },
    add() { openForm(null); },
    edit() { openForm(store.byId('stays', sel)); },
    async copy(el) { toast((await copyText(el.dataset.text)) ? '복사했어요' : '복사하지 못했어요'); },
  },
};
