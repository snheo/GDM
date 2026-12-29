// 여행 기록: 날짜마다 카드 여러 장. 카드는 제목 · 사진/동영상 · 내용이고, 체크한 것만 동영상에 넣어요.
import { filmOn } from '../lib/extra.js';
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { fab } from '../components/fab.js';
import { regionDays, pickRegion } from '../components/regionDays.js';
import { openVideoMaker } from '../components/videoMaker.js';
import { keepChipPosition } from '../lib/chipbar.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { ensureCards, cardsByDate, mediaOf } from '../lib/journal.js';
import { shrinkImage, VIDEO_MAX } from '../lib/image.js';
import { esc, md, dow, uid } from '../utils.js';

const PROMPT = '* 최고의 순간, 고마웠던 것, 웃겼던 것, 아쉬웠던 것';
const urls = [];
const blobUrl = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const dayOfDate = () => store.trip().days.find((d) => d.date === ui.jdate) || store.trip().days[0];
const sheetTitle = (text) => `<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${text}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>`;

// 저장하지 않고 창을 닫아도 쓰던 것이 남게 (앱을 켜 둔 동안)
const drafts = new Map();

const thumb = (video, url) => (video
  ? `${url ? `<video src="${url}#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video>` : ''}<span class="playb">${ic('play', 'sm')}</span>`
  : url ? `<img src="${url}" alt="">` : '<span class="tiny muted">파일 없음</span>');

async function openViewer(id) {
  const p = store.byId('photos', id);
  const f = p?.fileId ? await db.get('files', p.fileId) : null;
  const media = !f ? '<div class="card flat small muted">파일이 이 기기에 없어요</div>'
    : p.video ? `<video src="${blobUrl(f.blob)}" controls playsinline preload="metadata" style="display:block;width:100%;max-height:60vh;border-radius:12px;background:#000"></video>`
    : `<img src="${blobUrl(f.blob)}" alt="" style="width:100%;border-radius:12px">`;
  sheet.open(`${sheetTitle(p.video ? '동영상' : '사진')}${media}`);
}

async function removeCard(cardId) {
  for (const m of mediaOf(cardId)) { if (m.fileId) await db.delete('files', m.fileId); await store.remove('photos', m.id); }
  await store.remove('journal', cardId);
  drafts.delete(cardId);
}

// 카드의 휴지통 아이콘: 한 번 더 확인해요
function openDelete(cardId) {
  const card = store.byId('journal', cardId), count = mediaOf(cardId).length;
  sheet.open(`${sheetTitle('기록을 삭제할까요?')}
    <div class="small muted">${esc(card.title || card.content.slice(0, 40) || '제목 없는 기록')}${count ? ` · 사진·동영상 ${count}개` : ''}<br>지우면 되돌릴 수 없어요.</div>
    <button class="btn danger block" data-action="yes" style="margin-top:12px">${ic('trash', 'sm')}삭제</button>
    <button class="btn line block" data-action="close" style="margin-top:8px">취소</button>`, {
    actions: { async yes(el) { el.disabled = true; await removeCard(cardId); sheet.close(); toast('삭제했어요'); nav.rerender(); } },
  });
}

async function openEditor(cardId) {
  const card = cardId ? store.byId('journal', cardId) : null;
  const date = card?.date || ui.jdate, key = cardId || `new:${date}`;
  const d = drafts.get(key) || { title: card?.title || '', content: card?.content || '', added: [], removed: new Set() };
  const keep = () => drafts.set(key, d); // 고친 것이 있을 때만 남겨요
  const existing = [];
  for (const m of card ? mediaOf(card.id) : []) {
    const f = m.fileId ? await db.get('files', m.fileId) : null;
    existing.push({ ...m, url: f ? blobUrl(f.blob) : '' });
  }
  let saving = false;

  const tiles = () => [
    ...existing.filter((m) => !d.removed.has(m.id)).map((m) => `<div class="tile jthumb">${thumb(m.video, m.url)}<button type="button" class="jx" data-action="drop" data-id="${m.id}" aria-label="빼기">${ic('x', 'sm')}</button></div>`),
    ...d.added.map((a, i) => `<div class="tile jthumb">${thumb(a.video, a.url)}<button type="button" class="jx" data-action="drop-new" data-i="${i}" aria-label="빼기">${ic('x', 'sm')}</button></div>`),
  ].join('');
  const redraw = () => { const box = document.getElementById('je-media'); if (box) box.innerHTML = tiles(); };

  sheet.open(`${sheetTitle(`${md(date)}(${dow(date)}) ${card ? '기록 고치기' : '기록 추가'}`)}
    <form data-form="card" class="stack" style="gap:10px">
      <div class="field"><label class="lbl" for="je-t">제목</label><input class="inp" id="je-t" name="title" value="${esc(d.title)}" autocomplete="off"></div>
      <div class="field"><label class="lbl" for="je-c">내용</label><textarea class="inp" id="je-c" name="content" rows="5" placeholder="${PROMPT}">${esc(d.content)}</textarea></div>
      <div class="field"><span class="lbl">사진·동영상</span><div class="photos" id="je-media">${tiles()}</div>
        <label class="btn sm line" for="je-f" style="cursor:pointer;margin-top:8px;align-self:flex-start">${ic('camera', 'sm')}사진·동영상 올리기</label><input id="je-f" type="file" accept="image/*,video/*" multiple hidden data-change="pick"></div>
      <button class="btn block" type="submit">저장</button>
      <button class="btn line block" type="button" data-action="cancel">취소</button></form>`, {
    mount(el) {
      el.querySelector('form').addEventListener('input', (e) => {
        if (e.target.name === 'title' || e.target.name === 'content') { d[e.target.name] = e.target.value; keep(); }
      });
    },
    changes: {
      pick(el) {
        let big = 0;
        for (const file of el.files) {
          const video = file.type.startsWith('video/');
          if (video && file.size > VIDEO_MAX) { big++; continue; }
          d.added.push({ file, video, url: URL.createObjectURL(file) });
        }
        el.value = '';
        if (d.added.length) keep();
        if (big) toast(`동영상 ${big}개는 100MB 가 넘어 뺐어요`);
        redraw();
      },
    },
    actions: {
      drop(el) { d.removed.add(el.dataset.id); keep(); redraw(); },
      'drop-new'(el) { const [gone] = d.added.splice(Number(el.dataset.i), 1); URL.revokeObjectURL(gone.url); redraw(); },
      cancel() { d.added.forEach((a) => URL.revokeObjectURL(a.url)); drafts.delete(key); sheet.close(); nav.rerender(); },
    },
    forms: {
      async card() {
        if (saving) return;
        const title = d.title.trim(), content = d.content.trim();
        const left = existing.filter((m) => !d.removed.has(m.id)).length;
        if (!title && !content && !left && !d.added.length) { toast('제목, 내용, 사진 중 하나는 넣어 주세요'); return; }
        saving = true;
        const tripId = store.trip().id;
        const row = await store.save('journal', { ...(card || { id: uid(), tripId, date, card: 1, useTitle: true, usePhoto: true, useContent: true, created: Date.now() }), title, content });
        let failed = 0, order = Date.now();
        for (const a of d.added) {
          try {
            const blob = a.video ? a.file : await shrinkImage(a.file);
            const fileId = uid();
            await db.put('files', { id: fileId, name: a.file.name, type: blob.type || a.file.type, size: blob.size, blob, updatedAt: Date.now() });
            await store.save('photos', { tripId, date, cardId: row.id, caption: '', fileId, hue: 200, video: a.video, created: order++ });
          } catch { failed++; }
          URL.revokeObjectURL(a.url);
        }
        for (const m of existing.filter((x) => d.removed.has(x.id))) { if (m.fileId) await db.delete('files', m.fileId); await store.remove('photos', m.id); }
        drafts.delete(key); sheet.close();
        toast(failed ? `${failed}개는 저장하지 못했어요 (저장 공간을 확인해 주세요)` : '저장했어요');
        nav.rerender();
      },
    },
  });
}

export default {
  id: 'journal', tab: 'more',

  async render() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    await ensureCards();
    const trip = store.trip(), date = ui.jdate;
    const region = regionDays(trip, dayOfDate().n, { chipsId: 'jr-days', key: 'jregion' });
    const files = new Map((await db.getAll('files')).map((f) => [f.id, f]));
    const use = (card, field, name) => `<input type="checkbox" class="juse" data-change="use" data-id="${card.id}" data-f="${field}" ${card[field] !== false ? 'checked' : ''} aria-label="동영상에 ${name} 넣기" title="동영상에 ${name} 넣기">`;
    const cards = cardsByDate(date).map((card) => {
      const media = mediaOf(card.id);
      return `<section class="card jcard">
        <div class="jrow">${card.title ? use(card, 'useTitle', '제목') : '<span></span>'}<b class="grow">${esc(card.title || '')}</b><span class="jtools"><button class="xbtn" data-action="edit" data-id="${card.id}" aria-label="수정" title="수정">${ic('pen', 'sm')}</button><button class="xbtn" data-action="remove" data-id="${card.id}" aria-label="삭제" title="삭제">${ic('trash', 'sm')}</button></span></div>
        ${media.length ? `<div class="jrow">${use(card, 'usePhoto', '사진·동영상')}<div class="photos grow">${media.map((m) => { const f = files.get(m.fileId);
          return `<button class="tile jthumb" data-action="view" data-id="${m.id}" aria-label="${m.video ? '동영상' : '사진'} 크게 보기">${thumb(m.video, f ? blobUrl(f.blob) : '')}</button>`; }).join('')}</div></div>` : ''}
        ${card.content ? `<div class="jrow">${use(card, 'useContent', '내용')}<div class="grow jtext">${esc(card.content)}</div></div>` : ''}
      </section>`;
    });
    const total = cardsByDate().length;
    return `${header('여행 기록', { right: region.select })}<div class="stack">
      ${region.chips}
      ${cards.length ? `<div class="tiny muted">체크한 것만 동영상에 들어가요</div>${cards.join('')}` : '<div class="card flat small muted" style="text-align:center;padding:18px">이 날의 기록이 아직 없어요.<br>오른쪽 아래 + 를 눌러 추가해요.</div>'}
      <button class="btn line block" data-action="video" ${total ? '' : 'disabled'}>${ic('play', 'sm')}이 기록들을 이어 붙여 동영상 만들기</button>
      ${filmOn() ? `<button class="btn block" data-go="film">${ic('film', 'sm')}템플릿으로 여행 영상 만들기</button>` : ''}
    </div>
    ${fab('기록 추가')}`;
  },

  mount(el) {
    keepChipPosition(el.querySelector('#jr-days'), `journal-days-${ui.jregion ?? 'all'}`);
    const has = new Set(cardsByDate().map((c) => c.date)); // 기록이 있는 날짜에 점
    el.querySelectorAll('#jr-days [data-n]').forEach((b) => {
      if (has.has(store.trip().days.find((d) => d.n === Number(b.dataset.n))?.date)) b.classList.add('has');
    });
  },

  actions: {
    day(el) { ui.jdate = store.trip().days.find((d) => d.n === Number(el.dataset.n)).date; nav.rerender(); },
    add() { openEditor(null); },
    edit(el) { openEditor(el.dataset.id); },
    remove(el) { openDelete(el.dataset.id); },
    view(el) { openViewer(el.dataset.id); },
    video() { openVideoMaker(ui.jdate); },
  },

  changes: {
    region(el) {
      const n = pickRegion(el.value, dayOfDate().n, 'jregion');
      ui.jdate = store.trip().days.find((d) => d.n === n).date;
      nav.rerender();
    },
    async use(el) {
      const card = store.byId('journal', el.dataset.id);
      card[el.dataset.f] = el.checked;
      await store.save('journal', card);
    },
  },
};
