// 예약 보관함: 텍스트 / PDF / 사진 보관. "민감" 표시한 항목은 가려서 보여주고 내보내기에서 기본 제외돼요.
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { shrinkImage } from '../lib/image.js';
import { esc, fmtBytes, formValues, uid, linkify } from '../utils.js';

const KIND_LABEL = { pdf: 'PDF', img: '사진', txt: '텍스트' };
const FILTERS = { PDF: 'pdf', 사진: 'img', 텍스트: 'txt' };
const hueOf = (v, i) => 190 + ((i * 47) % 150);
const urls = []; // 만든 임시 주소는 다음 그리기 때 정리해요
const blobUrl = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };

async function openView(id) {
  const v = store.byId('vault', id);
  const file = v.fileId ? await db.get('files', v.fileId) : null;
  let reveal = false, confirmDel = false;
  const body = () => v.sensitive && !reveal ? '<span class="secret">••••••••  ••••••  ••••</span>' : linkify(esc(v.body)).replace(/\n/g, '<br>');
  const fileHtml = () => {
    if (!file || (v.sensitive && !reveal)) return file ? `<div class="card flat small">${ic('lock', 'sm')} 첨부 파일 (${esc(file.name)})은 눈 아이콘을 누르면 보여요.</div>` : '';
    const u = blobUrl(file.blob);
    return file.type.startsWith('image/')
      ? `<img src="${u}" alt="${esc(v.title)}" style="width:100%;border-radius:12px;margin-bottom:10px">`
      : `<a class="btn line block" href="${u}" target="_blank" rel="noopener" style="margin-bottom:10px">${ic('file', 'sm')}${esc(file.name)} 열기 (${fmtBytes(file.size)})</a>`;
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
  const v = id ? store.byId('vault', id) : { kind: 'txt', title: '', tag: '', body: '', sensitive: false, fileId: null };
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${id ? '보관 항목 수정' : '보관함에 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="vf-title">제목</label><input class="inp" id="vf-title" name="title" value="${esc(v.title)}" placeholder="예: 호텔 예약 확인서" required></div>
      <div class="field"><span class="lbl">종류</span><div class="rchips">${Object.entries(KIND_LABEL).map(([k, l]) => `<label class="rchip"><input type="radio" name="kind" value="${k}" ${k === v.kind ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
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
      await store.save('vault', { ...(v.id ? v : { tripId: store.trip().id }), title: f.title.trim(), kind: f.kind, tag: f.tag.trim(), body: f.body, sensitive: !!f.sensitive, fileId });
      sheet.close(); toast('저장했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'vault', tab: 'vault',

  async render() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const files = new Map((await db.getAll('files')).map((f) => [f.id, f]));
    const list = store.all('vault').filter((v) => ui.vf === '전체' || v.kind === FILTERS[ui.vf]);
    const total = [...files.values()].reduce((a, f) => a + f.size, 0);
    return `${header('예약 보관함', { back: null, right: `<button class="act" data-action="add">${ic('plus', 'sm')}추가</button>` })}<div class="stack">
      <div class="card flat row">${ic('wifioff')}<div class="small">모든 파일은 이 기기에 저장돼 인터넷 없이 열려요 · 전체 ${store.all('vault').length}개 · 첨부 ${files.size}개 (${fmtBytes(total)})</div></div>
      <div class="chips">${['전체', 'PDF', '사진', '텍스트'].map((f) => `<button class="chip" data-action="filter" data-v="${f}" aria-pressed="${ui.vf === f}">${f}</button>`).join('')}</div>
      ${list.length ? `<div class="vgrid">${list.map((v, i) => {
        const f = v.fileId ? files.get(v.fileId) : null;
        const thumb = f && f.type.startsWith('image/') && !v.sensitive ? `<img src="${blobUrl(f.blob)}" alt="">` : ic(v.kind === 'pdf' ? 'file' : v.kind === 'img' ? 'image' : 'text', 'lg');
        return `<button class="vitem" data-action="open" data-id="${v.id}"><div class="vthumb" style="background:linear-gradient(135deg,hsl(${hueOf(v, i)} 45% 48%),hsl(${hueOf(v, i) + 40} 50% 32%))">${thumb}${v.sensitive ? `<span class="lockb">${ic('lock', 'sm')}</span>` : ''}</div>
          <div><b class="small">${esc(v.title)}</b><div class="tiny muted">${KIND_LABEL[v.kind]}${f ? ' · ' + fmtBytes(f.size) : ''}</div></div>${v.tag ? `<span class="pill gray" style="align-self:flex-start">${esc(v.tag)}</span>` : ''}</button>`;
      }).join('')}</div>` : '<div class="card flat small muted" style="text-align:center;padding:22px">이 종류의 보관 항목이 없어요.</div>'}
    </div>`;
  },

  actions: {
    add() { openForm(null); },
    open(el) { openView(el.dataset.id); },
    filter(el) { ui.vf = el.dataset.v; nav.rerender(); },
  },
};
