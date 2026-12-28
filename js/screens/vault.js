// 보관함: 파일 탐색기처럼 폴더와 파일 목록으로 보여줘요. (PDF·사진·텍스트 메모)
// 폴더는 직접 만들어요(한 단계). 항목의 folder 에 폴더 이름을 적고, 빈 폴더도 남도록 설정 'vaultFolders' 에 이름을 모아 둬요.
// 지금 열어 둔 폴더는 방문 기록에 적어 둬서, 뒤로가기를 누르면 위로 올라가요.
// "민감" 표시한 항목은 가려서 보여주고 내보내기에서 기본 제외돼요.
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { fab } from '../components/fab.js';
import { regionFilter } from '../components/regionFilter.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { shrinkImage } from '../lib/image.js';
import { openFile } from '../lib/openFile.js';
import { esc, fmtBytes, formValues, uid, linkify } from '../utils.js';

const KIND_LABEL = { pdf: 'PDF', img: '사진', txt: '텍스트' };
const KIND_ICON_V = { pdf: 'file', img: 'image', txt: 'text' };
const urls = []; // 만든 임시 주소는 다음 그리기 때 정리해요
const blobUrl = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
let cache = new Map(); // fileId → 파일. 누르자마자 열 수 있게 화면을 그릴 때 읽어 둬요

const current = () => history.state?.folder || ''; // 열어 둔 폴더. 빈 글자면 맨 위
// 순서는 만든 순서대로 (내 PC 보관함에서 옮긴 폴더는 그 번호 순)
const folderNames = () => [...new Set([...(store.setting('vaultFolders') || []), ...store.all('vault').map((v) => v.folder).filter(Boolean)])];
const inArea = (area) => (v) => !area.name || !v.area || v.area === area.name; // 지역 표시가 없는 항목은 어느 지역에서나 보여요
const shortDate = (ts) => { if (!ts) return ''; const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()}`; };
window.addEventListener('popstate', () => { if (location.hash === '#/vault') nav.rerender(); });

// 처음 한 번: 둘 이상이 함께 쓰는 분류(교통, 추천 등)로 폴더를 만들어 담아 둬요
async function makeFirstFolders() {
  const items = store.all('vault');
  if (store.setting('vaultFolders') || !items.length) return;
  const count = {};
  items.forEach((v) => { if (v.tag) count[v.tag] = (count[v.tag] || 0) + 1; });
  const names = Object.keys(count).filter((t) => count[t] > 1);
  for (const v of [...items]) if (v.folder === undefined && names.includes(v.tag)) await store.save('vault', { ...v, folder: v.tag });
  await store.setSetting('vaultFolders', names);
}

const sheetTitle = (text) => `<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${text}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>`;

// + 버튼: 맨 위에서는 폴더도 만들 수 있어요
function openAdd() {
  if (current()) { openForm(null); return; }
  sheet.open(`${sheetTitle('추가')}<div class="stack" style="gap:8px">
    <button class="btn line block" data-action="new-folder">${ic('folder', 'sm')}새 폴더</button>
    <button class="btn block" data-action="new-item">${ic('plus', 'sm')}파일·메모 추가</button></div>`, {
    actions: { 'new-folder'() { openFolder(''); }, 'new-item'() { openForm(null); } },
  });
}

// 폴더 만들기(old 가 빈 글자) / 이름 바꾸기·삭제
function openFolder(old) {
  let confirmDel = false;
  const moveAll = async (from, to) => { for (const v of store.all('vault').filter((x) => x.folder === from)) await store.save('vault', { ...v, folder: to }); };
  sheet.open(`${sheetTitle(old ? '폴더 수정' : '새 폴더')}
    <form data-form="folder" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="fd-n">폴더 이름</label><input class="inp" id="fd-n" name="name" value="${esc(old)}" maxlength="30" placeholder="예: 여권·서류" required></div>
      <button class="btn block" type="submit">저장</button>
      ${old ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">폴더 삭제</span></button>
      <div class="tiny muted">폴더만 지우고 안의 항목은 맨 위로 옮겨요.</div>` : ''}</form>`, {
    forms: { async folder(form) {
      const name = formValues(form).name.trim();
      if (!name) { toast('폴더 이름을 입력해 주세요'); return; }
      if (name !== old && folderNames().includes(name)) { toast('같은 이름의 폴더가 있어요'); return; }
      await store.setSetting('vaultFolders', old ? folderNames().map((n) => (n === old ? name : n)) : [...folderNames(), name]);
      if (old && name !== old) await moveAll(old, name);
      sheet.close(); toast(old ? '바꿨어요' : '폴더를 만들었어요'); nav.rerender();
    } },
    actions: { async delete() {
      if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      await store.setSetting('vaultFolders', folderNames().filter((n) => n !== old));
      await moveAll(old, '');
      sheet.close(); toast('폴더를 삭제했어요'); nav.rerender();
    } },
  });
}

async function openView(id) {
  const v = store.byId('vault', id);
  const file = v.fileId ? await db.get('files', v.fileId) : null;
  let reveal = false, confirmDel = false;
  const body = () => v.sensitive && !reveal ? '<span class="secret">••••••••  ••••••  ••••</span>' : linkify(esc(v.body)).replace(/\n/g, '<br>');
  const fileHtml = () => {
    if (!file || (v.sensitive && !reveal)) return file ? `<div class="card flat small">${ic('lock', 'sm')} 첨부 파일 (${esc(file.name)})은 눈 아이콘을 누르면 보여요.</div>` : '';
    return `<button class="btn line block" data-action="file" style="margin-bottom:10px">${ic(file.type.startsWith('image/') ? 'image' : 'file', 'sm')}<span style="overflow-wrap:anywhere;min-width:0">${esc(file.name)} 열기 (${fmtBytes(file.size)})</span></button>`;
  };
  const paint = () => { document.getElementById('vview').innerHTML = `${fileHtml()}<div class="card flat small" style="line-height:1.8">${body()}</div>`; };

  sheet.open(`<div class="row sp" style="margin-bottom:4px"><b style="font-size:16px">${esc(v.title)}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="row" style="gap:6px;margin-bottom:10px"><span class="pill gray">${KIND_LABEL[v.kind]}</span>${v.tag ? `<span class="pill gray">${esc(v.tag)}</span>` : ''}${v.sensitive ? `<span class="pill off">${ic('lock', 'sm')}민감</span>` : ''}</div>
    <div id="vview"></div>
    <div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap">
      ${v.sensitive ? `<button class="btn sm line" data-action="reveal"><span id="rv-icon">${ic('eye', 'sm')}</span><span id="rv-label">보기</span></button>` : ''}
      <button class="btn sm line" data-action="edit">${ic('pen', 'sm')}수정</button>
      <button class="btn sm danger" data-action="delete" style="margin-left:auto">${ic('trash', 'sm')}<span id="del-label">삭제</span></button></div>`, {
    mount: paint,
    actions: {
      reveal() { reveal = !reveal; document.getElementById('rv-icon').innerHTML = ic(reveal ? 'eyeoff' : 'eye', 'sm'); document.getElementById('rv-label').textContent = reveal ? '가리기' : '보기'; paint(); },
      file() { openFile(file); },
      edit() { openForm(id); },
      async delete() {
        if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
        if (v.fileId) await db.delete('files', v.fileId);
        await store.remove('vault', id); sheet.close(); toast('삭제했어요'); nav.rerender();
      },
    },
  });
}

function openForm(id) {
  const v = id ? store.byId('vault', id) : { kind: 'txt', title: '', tag: '', body: '', sensitive: false, fileId: null, area: ui.filter.vault || '', folder: current() };
  const { regions } = regionFilter('vault');
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${id ? '보관 항목 수정' : '보관함에 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="vf-title">제목</label><input class="inp" id="vf-title" name="title" value="${esc(v.title)}" placeholder="예: 호텔 예약 확인서" required></div>
      <div class="field"><label class="lbl" for="vf-folder">폴더</label><select class="inp" id="vf-folder" name="folder"><option value="">보관함 (맨 위)</option>${folderNames().map((n) => `<option ${n === v.folder ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
      <div class="field"><span class="lbl">종류</span><div class="rchips">${Object.entries(KIND_LABEL).map(([k, l]) => `<label class="rchip"><input type="radio" name="kind" value="${k}" ${k === v.kind ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
      ${regions.length > 1 ? `<div class="field"><label class="lbl" for="vf-area">지역</label><select class="inp" id="vf-area" name="area"><option value="">공통 (어느 지역에서나 보임)</option>${regions.map((r) => `<option ${r.name === v.area ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></div>` : ''}
      <div class="field"><label class="lbl" for="vf-file">파일 첨부 (선택, PDF 또는 사진)</label><input class="inp" id="vf-file" name="file" type="file" accept="application/pdf,image/*">${v.fileId ? '<div class="tiny muted" style="margin-top:4px">이미 첨부된 파일이 있어요. 새로 고르면 바뀌어요.</div>' : ''}</div>
      <div class="field"><label class="lbl" for="vf-tag">한 줄 설명</label><input class="inp" id="vf-tag" name="tag" value="${esc(v.tag)}" placeholder="예: 예약번호 K7QH2M"></div>
      <div class="field"><label class="lbl" for="vf-body">내용</label><textarea class="inp" id="vf-body" name="body" placeholder="텍스트 내용">${esc(v.body)}</textarea></div>
      <label class="check"><input type="checkbox" name="sensitive" ${v.sensitive ? 'checked' : ''}><span>민감 정보예요 <span class="muted">(목록에서 가리고, 내보내기에서 기본 제외)</span></span></label>
      <button class="btn block" type="submit">저장</button></form>`, {
    forms: { async save(form) {
      const f = formValues(form);
      if (!f.title.trim()) { toast('제목을 입력해 주세요'); return; }
      let fileId = v.fileId;
      const picked = form.elements.file.files[0];
      if (picked) {
        const blob = f.kind === 'img' ? await shrinkImage(picked) : picked;
        if (v.fileId) await db.delete('files', v.fileId);
        fileId = uid();
        await db.put('files', { id: fileId, name: picked.name, type: blob.type || picked.type, size: blob.size, blob, updatedAt: Date.now() });
      }
      await store.save('vault', { ...(v.id ? v : { tripId: store.trip().id }), title: f.title.trim(), kind: f.kind, tag: f.tag.trim(), body: f.body, sensitive: !!f.sensitive, fileId, area: f.area ?? v.area ?? '', folder: f.folder });
      sheet.close(); toast('저장했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'vault', tab: 'vault',

  async render() {
    await makeFirstFolders();
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const files = cache = new Map((await db.getAll('files')).map((f) => [f.id, f]));
    const area = regionFilter('vault'), folders = folderNames();
    const all = store.all('vault').filter(inArea(area));
    const here = folders.includes(current()) ? current() : '';
    const items = all.filter((v) => (folders.includes(v.folder) ? v.folder : '') === here).sort((x, y) => x.title.localeCompare(y.title, 'ko'));
    const total = [...files.values()].reduce((a, f) => a + f.size, 0);

    const folderRow = (name) => `<div class="frow" role="button" tabindex="0" data-action="folder" data-name="${esc(name)}"><span class="ficon dir">${ic('folder')}</span>
      <span class="grow"><b>${esc(name)}</b><span class="tiny muted">항목 ${all.filter((v) => v.folder === name).length}개</span></span>
      <button class="xbtn" data-action="folder-edit" data-name="${esc(name)}" aria-label="${esc(name)} 폴더 수정">${ic('pen', 'sm')}</button></div>`;

    const itemRow = (v) => {
      const f = v.fileId ? files.get(v.fileId) : null;
      const thumb = f && f.type.startsWith('image/') && !v.sensitive ? `<img src="${blobUrl(f.blob)}" alt="">` : ic(KIND_ICON_V[v.kind]);
      const meta = [KIND_LABEL[v.kind], f ? fmtBytes(f.size) : '', shortDate(v.updatedAt), v.tag && v.tag !== here ? v.tag : ''].filter(Boolean).join(' · ');
      return `<div class="frow" role="button" tabindex="0" data-action="open" data-id="${v.id}"><span class="ficon">${thumb}</span>
        <span class="grow"><b>${v.sensitive ? ic('lock', 'sm') : ''}${esc(v.title)}</b><span class="tiny muted">${esc(meta)}</span></span>
        ${f && !v.sensitive ? `<button class="xbtn" data-action="detail" data-id="${v.id}" aria-label="${esc(v.title)} 내용 보기·수정">${ic('pen', 'sm')}</button>` : ''}</div>`;
    };

    const rows = [...(here ? [] : folders.map(folderRow)), ...items.map(itemRow)];
    return `${header('보관함', { right: area.select })}<div class="stack" style="padding-bottom:64px">
      <div class="fpath">${here ? `<button class="xbtn" data-action="up" aria-label="위 폴더로">${ic('back', 'sm')}</button><button class="flink" data-action="up">보관함</button>${ic('chev', 'sm')}<b>${esc(here)}</b>` : `${ic('folder', 'sm')}<b>보관함</b>`}</div>
      ${rows.length ? `<section class="card flist">${rows.join('')}</section>` : '<div class="card flat small muted" style="text-align:center;padding:22px">비어 있어요. 오른쪽 아래 + 로 넣어 보세요.</div>'}
      <div class="tiny muted" style="text-align:center">${here ? '' : `폴더 ${folders.length}개 · `}항목 ${here ? items.length : all.length}개 · 첨부 ${files.size}개 (${fmtBytes(total)}) · 인터넷 없이 열려요</div>
    </div>${fab('추가')}`;
  },

  changes: { area(el) { ui.filter.vault = el.value; nav.rerender(); } },

  actions: {
    add() { openAdd(); },
    folder(el) { history.pushState({ folder: el.dataset.name }, ''); nav.rerender(); },
    up() { history.back(); },
    'folder-edit'(el) { openFolder(el.dataset.name); },
    open(el) {
      // 파일이 있으면 바로 다른 앱으로. 민감 항목과 글만 있는 항목은 창을 열어요
      const v = store.byId('vault', el.dataset.id), f = v.fileId && cache.get(v.fileId);
      if (f && !v.sensitive) openFile(f); else openView(v.id);
    },
    detail(el) { openView(el.dataset.id); },
  },
};
