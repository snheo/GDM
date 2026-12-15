// 여행 기록: 날짜별 일기, 사진 모으기, 추억 영상 자동 만들기
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { shrinkImage } from '../lib/image.js';
import { makeVideo, canRecord } from '../lib/video.js';
import { esc, md, dow, uid, download, stamp, formValues } from '../utils.js';

const urls = [];
const blobUrl = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const vid = { state: 'idle', progress: 0, url: '', blob: null }; // 영상 만들기 상태 (화면을 오가도 유지)

function vidBox() {
  if (vid.state === 'busy') return `<canvas id="vcanvas" style="display:block;width:100%;border-radius:12px"></canvas><div class="small" style="margin-top:8px">영상 만드는 중… <span class="num" id="vpct">${Math.round(vid.progress * 100)}%</span></div><div class="bar" style="margin-top:6px"><i id="vbar" style="width:${vid.progress * 100}%"></i></div>`;
  if (vid.state === 'done') return `<div class="vid"><video src="${vid.url}" controls playsinline></video></div><div class="row sp small" style="margin-top:8px"><span>완성 · 약 ${Math.round(vid.seconds)}초</span><button class="btn sm soft" data-action="save-video">${ic('download', 'sm')}영상 파일로 저장</button></div>`;
  return `<button class="btn block" data-action="make-video">${ic('film', 'sm')}영상 만들기</button>`;
}

async function openPhoto(id) {
  const p = store.byId('photos', id);
  const f = p.fileId ? await db.get('files', p.fileId) : null;
  let confirmDel = false;
  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${esc(p.caption || '사진')}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    ${f ? `<img src="${blobUrl(f.blob)}" alt="${esc(p.caption)}" style="width:100%;border-radius:12px">` : `<div class="tile" style="aspect-ratio:16/9;font-size:16px;background:linear-gradient(135deg,hsl(${p.hue} 50% 58%),hsl(${p.hue + 35} 55% 36%))">${esc(p.caption)} (예시 사진)</div>`}
    <form data-form="cap" class="stack" style="gap:8px;margin-top:10px"><div class="field"><label class="lbl" for="ph-c">설명</label><input class="inp" id="ph-c" name="caption" value="${esc(p.caption)}"></div>
      <div class="row" style="gap:8px"><button class="btn grow" type="submit">저장</button><button class="btn danger" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button></div></form>`, {
    forms: { async cap(form) { p.caption = formValues(form).caption.trim(); await store.save('photos', p); sheet.close(); nav.rerender(); } },
    actions: { async delete() {
      if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      if (p.fileId) await db.delete('files', p.fileId);
      await store.remove('photos', id); sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'journal', tab: 'more',

  async render() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const trip = store.trip(), date = ui.jdate;
    const entry = store.all('journal').find((j) => j.date === date);
    const dayInfo = trip.days.find((d) => d.date === date);
    const goalBtn = (kind, icon, label, text, done) => text ? `<button class="goal ${done ? 'done' : ''}" data-action="goal" data-kind="${kind}" aria-pressed="${!!done}"><span class="gbox">${ic('tick', 'sm')}</span><span class="gtx"><span class="glabel">${ic(icon, 'sm')} ${label}</span>${esc(text)}</span></button>` : '';
    const dayGoals = dayInfo && (dayInfo.photo || dayInfo.celebrate)
      ? `<section class="card"><b class="small">이날 챙길 것</b>${goalBtn('photo', 'camera', '사진 스팟', dayInfo.photo, dayInfo.photoDone)}${goalBtn('celebrate', 'heart', '기념', dayInfo.celebrate, dayInfo.celebrateDone)}</section>` : '';
    const photos = store.all('photos');
    const files = new Map((await db.getAll('files')).map((f) => [f.id, f]));
    const others = store.all('journal').filter((j) => j.date !== date && j.text).sort((a, b) => b.date.localeCompare(a.date));
    return `${header('여행 기록')}<div class="stack">
      <div class="chips">${trip.days.map((d) => `<button class="chip num" data-action="date" data-v="${d.date}" aria-pressed="${d.date === date}">${md(d.date)}(${dow(d.date)})</button>`).join('')}</div>
      ${dayGoals}
      <section class="card"><div class="row sp"><b>${md(date)}(${dow(date)}) 일기</b><span class="pill gray">${entry?.text ? '저장됨' : '아직 비어 있어요'}</span></div>
        <form data-form="diary" class="stack" style="gap:8px;margin-top:8px"><label class="lbl" for="jt" style="margin:0">오늘 있었던 일을 적어 보세요</label>
          <textarea class="inp" id="jt" name="text" placeholder="가볍게 몇 줄이면 충분해요">${esc(entry?.text || '')}</textarea>
          <div class="row" style="gap:8px"><label class="btn sm line" for="jphoto" style="cursor:pointer">${ic('camera', 'sm')}사진 추가</label><input id="jphoto" type="file" accept="image/*" multiple hidden data-change="photos"><button class="btn sm" type="submit">일기 저장</button></div></form></section>

      <div class="sec-t"><h3>사진</h3><span class="num">${photos.length}장 · 파일 ${photos.filter((p) => p.fileId).length}장 저장됨</span></div>
      <div class="photos">${photos.map((p) => { const f = p.fileId ? files.get(p.fileId) : null;
        const bg = f ? `background-image:url('${blobUrl(f.blob)}')` : `background:linear-gradient(135deg,hsl(${p.hue} 50% 58%),hsl(${p.hue + 35} 55% 36%))`;
        return `<button class="tile" style="${bg}" data-action="photo" data-id="${p.id}" aria-label="${esc(p.caption)}">${f ? '' : esc(p.caption)}</button>`; }).join('')}</div>

      <section class="card"><div class="row"><span class="ibox acc">${ic('film')}</span><div class="grow"><b>추억 영상 자동 만들기</b><div class="tiny muted">사진과 문구로 짧은 영상을 만들어요</div></div></div>
        <div id="vidbox" style="margin-top:12px">${vidBox()}</div></section>

      ${others.length ? `<div class="sec-t"><h3>다른 날 일기</h3></div>${others.map((j) => `<section class="card"><div class="tiny muted">${md(j.date)}(${dow(j.date)})</div><div class="small" style="margin-top:4px">${esc(j.text)}</div></section>`).join('')}` : ''}
    </div>`;
  },

  mount(el) { if (vid.state === 'busy') vid.state = 'idle', el.querySelector('#vidbox').innerHTML = vidBox(); },

  actions: {
    date(el) { ui.jdate = el.dataset.v; nav.rerender(); },
    async goal(el) {
      const trip = store.trip(), day = trip.days.find((d) => d.date === ui.jdate);
      if (!day) return;
      const key = el.dataset.kind === 'photo' ? 'photoDone' : 'celebrateDone';
      day[key] = !day[key]; await store.save('trips', trip); nav.rerender();
    },
    photo(el) { openPhoto(el.dataset.id); },
    'save-video'() { download(vid.blob, `gildongmu_memory_${stamp()}.webm`); },
    async 'make-video'() {
      if (!canRecord()) { toast('이 브라우저는 영상 만들기를 지원하지 않아요. 크롬이나 엣지에서 열어 보세요.'); return; }
      const files = new Map((await db.getAll('files')).map((f) => [f.id, f]));
      const slides = [];
      for (const p of store.all('photos').slice(0, 12)) {
        const f = p.fileId ? files.get(p.fileId) : null;
        slides.push({ hue: p.hue ?? 200, caption: p.caption, img: f ? await createImageBitmap(f.blob) : null });
      }
      if (!slides.length) { toast('먼저 사진을 추가해 주세요'); return; }
      Object.assign(vid, { state: 'busy', progress: 0 });
      document.getElementById('vidbox').innerHTML = vidBox();
      try {
        const blob = await makeVideo({
          title: store.trip().name, slides, canvas: document.getElementById('vcanvas'),
          onProgress: (p) => { vid.progress = p; const bar = document.getElementById('vbar'); if (bar) { bar.style.width = p * 100 + '%'; document.getElementById('vpct').textContent = Math.round(p * 100) + '%'; } },
        });
        if (vid.url) URL.revokeObjectURL(vid.url);
        Object.assign(vid, { state: 'done', blob, url: URL.createObjectURL(blob), seconds: (slides.length + 2) * 1.6 });
      } catch (err) { vid.state = 'idle'; toast(err.message); }
      const box = document.getElementById('vidbox'); if (box) box.innerHTML = vidBox();
    },
  },

  changes: {
    async photos(el) {
      const files = [...el.files]; if (!files.length) return;
      for (const file of files) {
        const blob = await shrinkImage(file);
        const fileId = uid();
        await db.put('files', { id: fileId, name: file.name, type: blob.type || file.type, size: blob.size, blob, updatedAt: Date.now() });
        await store.save('photos', { tripId: store.trip().id, date: ui.jdate, caption: file.name.replace(/\.[^.]+$/, ''), fileId, hue: 200 });
      }
      toast(`사진 ${files.length}장을 저장했어요`); nav.rerender();
    },
  },

  forms: {
    async diary(form) {
      const text = formValues(form).text.trim();
      const cur = store.all('journal').find((j) => j.date === ui.jdate);
      await store.save('journal', { ...(cur || { tripId: store.trip().id, date: ui.jdate }), text });
      toast('일기를 저장했어요'); nav.rerender();
    },
  },
};
