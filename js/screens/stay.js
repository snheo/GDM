// 숙소 화면: 요약(몇 밤씩 어디서 자는지) / 상세. 상세는 숙소가 여러 곳이면 칩으로 고르고, 숙소명(누르면 구글 지도)·주소, 체크인/체크아웃, 정보(복사 버튼), 수정, 추가
import { store } from '../store.js';
import { ic } from '../icons.js';
import { placeLink } from '../lib/links.js';
import { header } from '../components/header.js';
import { fab } from '../components/fab.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { getNow } from '../config.js';
import { segment } from '../components/segment.js';
import { nights, cityColor, shortName } from '../lib/nights.js';
import { esc, md, dow, copyText, formValues } from '../utils.js';

const splitDT = (s) => { const [d, t] = (s || '').split(' '); return { d: d || '', t: t || '' }; };
const sorted = () => [...store.all('stays')].sort((a, b) => a.checkIn.localeCompare(b.checkIn));
const copyBtn = (text) => text ? `<button class="xbtn" data-action="copy" data-text="${esc(text)}" aria-label="복사" style="display:inline-grid;vertical-align:middle">${ic('copy', 'sm')}</button>` : '';
let sel = null; // 보고 있는 숙소 id
let mode = 'sum'; // 'sum' 요약 | 'all' 상세

// 요약: 전체 밤 수, 기간 막대(길이 = 밤 수), 숙소별 날짜와 밤 수
function summary() {
  const all = nights(store.trip());
  const groups = []; // 이어지는 같은 잠자리끼리 묶어요
  for (const n of all) {
    const key = n.stay ? n.stay.id : n.air ? 'air' : 'none';
    const last = groups[groups.length - 1];
    if (last?.key === key) last.count++;
    else groups.push({ key, stay: n.stay, air: n.air, from: n.date, count: 1 });
  }
  const day = (date) => `${md(date)}(${dow(date)})`;
  const name = (g) => (g.stay ? shortName(g.stay) : g.air ? '기내' : '숙소 없음');
  const range = (g) => (g.stay ? `${day(g.stay.checkIn.slice(0, 10))} ~ ${day(g.stay.checkOut.slice(0, 10))}` : day(g.from));
  const inStay = all.filter((n) => n.stay).length;
  return `<section class="card"><div class="row sp"><b>전체 ${all.length}박</b><span class="tiny muted">숙소 ${inStay}박${all.length - inStay ? ` · 그 밖 ${all.length - inStay}박` : ''}</span></div>
      <div class="nbar" aria-hidden="true">${groups.map((g) => `<span class="${cityColor(g.stay)}" style="flex:${g.count}">${g.count}박</span>`).join('')}</div></section>
    <section class="card flist">${groups.map((g) => `<div class="frow" ${g.stay ? `role="button" tabindex="0" data-action="detail" data-id="${g.stay.id}"` : ''}>
      <span class="ndot ${cityColor(g.stay)}"></span><span class="grow"><b>${esc(name(g))}</b><span class="tiny muted">${g.stay?.city ? esc(g.stay.city) + ' · ' : ''}${range(g)}</span></span>
      <b class="ncount num">${g.count}박</b></div>`).join('')}</section>`;
}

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
      ${f('address', '주소', v.address)}${f('phone', '전화', v.phone)}${f('wifi', 'Wi-Fi', v.wifi)}${f('breakfast', '조식', v.breakfast)}${f('ref', '예약번호', v.ref)}${f('note', '메모', v.note)}${f('q', '지도 검색어 (비우면 주소로 찾아요)', v.q)}
      <button class="btn block" type="submit">저장</button>
      ${isNew ? '' : `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">숙소 삭제</span></button>`}</form>`, {
    forms: { async save(form) {
      const x = formValues(form);
      if (!x.name.trim()) { toast('숙소 이름을 입력해 주세요'); return; }
      const nights = Math.max(0, Math.round((new Date(x.coD) - new Date(x.ciD)) / 86400000)) || 0;
      const row = { ...(s || { tripId: store.trip().id }), name: x.name.trim(), city: x.city.trim(), checkIn: `${x.ciD} ${x.ciT}`, checkOut: `${x.coD} ${x.coT}`, nights, address: x.address, phone: x.phone, wifi: x.wifi, breakfast: x.breakfast, ref: x.ref, note: x.note, q: x.q || x.address };
      const saved = await store.save('stays', row); sel = saved.id; mode = 'all'; sheet.close(); toast('저장했어요'); nav.rerender();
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
    if (!list.length) return `${header('숙소')}<div class="card flat small muted" style="text-align:center;padding:24px">아직 숙소가 없어요. 오른쪽 아래 + 로 적어 보세요.</div>${fab('숙소 추가')}`;
    // 처음 열 때: 오늘 머무는 숙소 → 없으면 첫 숙소
    if (!sel || !list.some((x) => x.id === sel)) {
      const today = getNow().date;
      sel = (list.find((x) => splitDT(x.checkIn).d <= today && today < splitDT(x.checkOut).d) || list[0]).id;
    }
    const s = list.find((x) => x.id === sel), ci = splitDT(s.checkIn), co = splitDT(s.checkOut);
    const rows = [['전화', s.phone, true], ['조식', s.breakfast], ['Wi-Fi', s.wifi, true], ['예약번호', s.ref, true]].filter((r) => r[1]);
    const head = `${header('숙소')}<div class="stack" style="padding-bottom:64px">${segment([['sum', '요약'], ['all', '상세']], mode)}`;
    if (mode === 'sum') return `${head}${summary()}</div>${fab('숙소 추가')}`;
    return `${head}
      ${list.length > 1 ? `<div class="chips">${list.map((x) => `<button class="chip" data-action="pick" data-id="${x.id}" aria-current="${x.id === sel}">${esc(x.city || x.name)}</button>`).join('')}</div>` : ''}
      <section class="card"><div class="row" style="align-items:flex-start"><span class="ibox">${ic('bed')}</span><div class="grow" style="min-width:0">
        <a class="stayname" href="${placeLink(s.q || s.address || s.name)}" target="_blank" rel="noopener" title="구글 지도에서 보기">${esc(s.name)} ${ic('pin', 'sm')}</a>
        ${s.address ? `<div class="small" style="overflow-wrap:anywhere">${esc(s.address)} ${copyBtn(s.address)}</div>` : ''}
        ${s.note ? `<div class="tiny muted">${esc(s.note)}</div>` : ''}</div>${s.nights ? `<span class="pill">${s.nights}박</span>` : ''}</div></section>
      <div class="grid2">
        <div class="card"><div class="tiny muted">체크인</div><div class="big num">${esc(ci.t)}</div><div class="tiny muted">${ci.d ? `${md(ci.d)}(${dow(ci.d)})` : ''}</div></div>
        <div class="card"><div class="tiny muted">체크아웃</div><div class="big num">${esc(co.t)}</div><div class="tiny muted">${co.d ? `${md(co.d)}(${dow(co.d)})` : ''}</div></div></div>
      <section class="card">${rows.length ? `<dl class="kv" style="margin-bottom:10px">${rows.map(([k, v, c]) => `<dt>${k}</dt><dd ${k === '전화' || k === 'Wi-Fi' || k === '예약번호' ? 'class="mono"' : ''}>${esc(v)} ${c ? copyBtn(v) : ''}</dd>`).join('')}</dl>` : ''}
        <button class="btn sm line" data-action="edit">${ic('pen', 'sm')}정보 수정</button></section>
      <button class="btn line block" data-go="vault">${ic('folder', 'sm')}보관함 열기</button></div>${fab('숙소 추가')}`;
  },

  actions: {
    mode(el) { mode = el.dataset.v; nav.rerender(); },
    detail(el) { sel = el.dataset.id; mode = 'all'; nav.rerender(); },
    pick(el) { sel = el.dataset.id; nav.rerender(); },
    add() { openForm(null); },
    edit() { openForm(store.byId('stays', sel)); },
    async copy(el) { toast((await copyText(el.dataset.text)) ? '복사했어요' : '복사하지 못했어요'); },
  },
};
