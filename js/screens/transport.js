// 교통 화면: 시간표(티켓 카드), 카드를 누르면 올려 둔 티켓(PDF·사진)을 폰의 앱으로 열어요
import { store } from '../store.js';
import { db } from '../db.js';
import { fab } from '../components/fab.js';
import { openFile } from '../lib/openFile.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { regionFilter } from '../components/regionFilter.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow, formValues, uid } from '../utils.js';

const KIND = [{ key: 'plane', label: '비행기' }, { key: 'train', label: '기차' }, { key: 'bus', label: '버스' }, { key: 'ship', label: '배' }];

const cache = new Map(); // fileId → 파일. 누르자마자 열 수 있게 화면을 그릴 때 읽어 둬요 (아이폰은 늦게 열면 막아요)
const filesOf = async (t) => (await Promise.all((t.fileIds || []).map((id) => db.get('files', id)))).filter(Boolean);

function ticket(t) {
  const n = t.fileIds?.length || 0;
  return `<div class="ticket" role="button" tabindex="0" data-action="view" data-id="${t.id}"><div class="top"><span class="row" style="gap:6px">${ic(t.kind === 'plane' ? 'plane' : 'train', 'sm')}${esc(t.title)}</span>
    <span class="row" style="gap:6px">${md(t.date)}(${dow(t.date)})<button class="xbtn" data-action="edit" data-id="${t.id}" aria-label="수정">${ic('pen', 'sm')}</button></span></div>
    <div class="mid"><div><div class="tm num">${esc(t.depTime)}</div><div class="pl">${esc(t.depPlace)}</div></div>
      <div class="arrow">${ic('chev', 'sm')}<span>${esc(t.dur)}</span></div>
      <div><div class="tm num">${esc(t.arrTime)}</div><div class="pl">${esc(t.arrPlace)}</div></div></div>
    <div class="bot"><span>${esc(t.memo1 || '')}</span><span>${esc(t.memo2 || '')}</span>${n ? `<span class="pill brand">${ic('file', 'sm')}티켓 ${n}</span>` : ''}</div></div>`;
}

// 파일이 여러 개면 어느 것을 열지 골라요
function openList(t, files) {
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${esc(t.title)}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="stack" style="gap:8px">${files.map((f) => `<button class="btn line block" data-action="file" data-fid="${f.id}">${ic(f.type.startsWith('image/') ? 'image' : 'file', 'sm')}<span style="overflow-wrap:anywhere;min-width:0">${esc(f.name)}</span></button>`).join('')}</div>`, {
    actions: { file(el) { openFile(files.find((f) => f.id === el.dataset.fid)); } },
  });
}

async function openForm(id) {
  const t = id ? store.byId('transports', id) : { kind: 'train', title: '', date: store.trip().start, depTime: '', depPlace: '', arrTime: '', arrPlace: '', dur: '', memo1: '', memo2: '' };
  const attached = id ? await filesOf(t) : [];
  const removed = new Set();
  const f = (name, label, type = 'text', ph = '') => `<div class="field"><label class="lbl" for="tf-${name}">${label}</label><input class="inp" id="tf-${name}" name="${name}" type="${type}" value="${esc(t[name] ?? '')}" placeholder="${ph}"></div>`;
  let confirm = false;
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${id ? '교통 수정' : '교통 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      <div class="field"><span class="lbl">종류</span><div class="rchips">${KIND.map((k) => `<label class="rchip"><input type="radio" name="kind" value="${k.key}" ${k.key === t.kind ? 'checked' : ''}><span>${k.label}</span></label>`).join('')}</div></div>
      ${f('title', '이름', 'text', '예: KE723, 라피트')}${f('date', '날짜', 'date')}
      <div class="grid2">${f('depTime', '출발 시각', 'time')}${f('arrTime', '도착 시각', 'time')}</div>
      <div class="grid2">${f('depPlace', '출발지')}${f('arrPlace', '도착지')}</div>
      ${f('dur', '소요 시간', 'text', '예: 1시간 55분')}${f('memo1', '메모 1', 'text', '좌석, 요금 등')}${f('memo2', '메모 2', 'text', '예약번호 등')}
      <div class="field"><label class="lbl" for="tf-files">티켓 파일 (PDF·사진, 여러 개 가능)</label><input class="inp" id="tf-files" name="files" type="file" accept="application/pdf,image/*" multiple>
        ${attached.map((a) => `<div class="row" data-file="${a.id}" style="gap:6px;margin-top:6px">${ic('file', 'sm')}<span class="grow small" style="overflow-wrap:anywhere">${esc(a.name)}</span><button class="xbtn" type="button" data-action="unfile" data-fid="${a.id}" aria-label="${esc(a.name)} 빼기">${ic('x', 'sm')}</button></div>`).join('')}</div>
      <button class="btn block" type="submit">저장</button>
      ${id ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button>` : ''}
    </form>`, {
    forms: { async save(form) {
      const { files: _picked, ...v } = formValues(form);
      if (!v.title.trim()) { toast('이름을 입력해 주세요'); return; }
      const fileIds = attached.map((a) => a.id).filter((x) => !removed.has(x));
      // QR·바코드가 읽히도록 사진도 줄이지 않고 그대로 저장해요
      for (const file of form.elements.files.files) {
        const fileId = uid();
        await db.put('files', { id: fileId, name: file.name, type: file.type, size: file.size, blob: file, updatedAt: Date.now() });
        fileIds.push(fileId);
      }
      for (const x of removed) await db.delete('files', x);
      await store.save('transports', { ...(t.id ? t : { tripId: store.trip().id }), ...v, fileIds });
      sheet.close(); toast('저장했어요'); nav.rerender();
    } },
    actions: {
      unfile(el) { removed.add(el.dataset.fid); el.closest('[data-file]').remove(); }, // 저장해야 실제로 지워져요
      async delete() {
        if (!confirm) { confirm = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
        for (const a of attached) await db.delete('files', a.id);
        await store.remove('transports', t.id); sheet.close(); toast('삭제했어요'); nav.rerender();
      },
    },
  });
}

export default {
  id: 'transport', tab: 'more',

  async render() {
    const area = regionFilter('transport'); // 옮겨 가는 날의 교통편은 두 지역에 모두 보여요
    const list = store.all('transports').filter((t) => area.hasDate(t.date)).sort((a, b) => (a.date + a.depTime).localeCompare(b.date + b.depTime));
    cache.clear();
    for (const t of list) for (const f of await filesOf(t)) cache.set(f.id, f);
    return `${header('교통', { right: area.select })}<div class="stack" style="padding-bottom:64px">
      <div class="sec-t"><h3>시간표</h3><span>${list.length}건 · 오프라인 저장</span></div>
      ${list.length ? list.map(ticket).join('') : '<div class="card flat small muted">아직 교통편이 없어요. 오른쪽 아래 + 로 적어 보세요.</div>'}
    </div>${fab('교통 추가')}`;
  },

  changes: { area(el) { ui.filter.transport = el.value; nav.rerender(); } },
  actions: {
    add() { openForm(null); },
    view(el) {
      const t = store.byId('transports', el.dataset.id);
      const files = (t.fileIds || []).map((id) => cache.get(id)).filter(Boolean);
      if (!files.length) openForm(t.id); // 아직 티켓이 없으면 올릴 수 있는 창
      else if (files.length === 1) openFile(files[0]);
      else openList(t, files);
    },
    edit(el) { openForm(el.dataset.id); },
  },
};
