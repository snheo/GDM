// 템플릿 하나를 고치는 창: 위에는 움직이는 미리보기, 아래에는 사진·동영상 자리와 글 칸. 고치면 바로 저장돼요.
import { db } from '../db.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { shrinkImage, VIDEO_MAX } from '../lib/image.js';
import { esc, uid } from '../utils.js';
import { W, H } from '../film/base.js';
import { KINDS } from '../film/kinds.js';
import { createFilm, editOf, fileIds, loadFonts, saveEdit } from '../film/project.js';

export const range = (s) => { const f = (v) => `${Math.floor(v / 60)}:${String(Math.floor(v % 60)).padStart(2, '0')}`; return `${f(s.t0)}~${f(s.t1)}`; };

// 고른 파일들을 자리에 차례로 넣어요. targets: [{ scene, n }]. 돌려주는 값은 실패 안내에 쓸 숫자예요
export async function putFiles(files, targets, onStep) {
  const res = { ok: 0, big: 0, bad: 0, left: Math.max(0, files.length - targets.length) };
  const queue = [...targets];
  for (const file of files) {
    if (!queue.length) break;
    onStep?.(res.ok + 1, Math.min(files.length, targets.length));
    const video = file.type.startsWith('video/');
    if (video && file.size > VIDEO_MAX) { res.big++; continue; }
    if (!video && !file.type.startsWith('image/')) { res.bad++; continue; }
    try {
      const blob = video ? file : await shrinkImage(file), { scene, n } = queue[0];
      const ext = video ? (file.name.split('.').pop() || 'mp4') : 'jpg', id = `film-${uid()}`;
      await db.put('files', { id, name: `여행영상 ${scene.no} ${KINDS[scene.type][0]} ${n + 1}.${ext}`, type: blob.type || file.type, size: blob.size, blob, updatedAt: Date.now() });
      const e = editOf(scene.id), old = e.p?.[n]?.f;
      await saveEdit(scene.id, { ...e, p: { ...e.p, [n]: { f: id, v: video } } });
      if (old) await db.delete('files', old);
      queue.shift(); res.ok++;
    } catch (err) { console.error(err); res.bad++; }
  }
  return res;
}
export function tellResult({ ok, big, bad, left }) {
  const more = [big && `100MB 넘는 동영상 ${big}개`, bad && `읽지 못한 파일 ${bad}개`, left && `자리가 없는 ${left}개`].filter(Boolean);
  toast(`${ok}개를 넣었어요${more.length ? ` · ${more.join(', ')}는 뺐어요` : ''}`);
}

let dirty = false;

export async function openFilmEditor(idx, onClose) {
  let have = await fileIds(), film = createFilm(have, 640), s = film.scenes[idx], sel = -1, saveTimer = 0, busy = false, began = performance.now();
  const id = s.id, [name, desc, fields] = KINDS[s.type], total = film.scenes.length, urls = [];
  const freeUrls = () => urls.splice(0).forEach((u) => URL.revokeObjectURL(u));

  const slotsHTML = async () => {
    freeUrls();
    const cells = await Promise.all(s.p.map(async (p) => {
      const label = p.label + (p.wantVideo ? ' (동영상)' : '');
      if (!p.mine) return `<label class="tile jthumb fslot" title="${esc(label)}">${ic(p.wantVideo ? 'play' : 'plus', 'sm')}<span>${esc(label)}</span><input type="file" accept="image/*,video/*" hidden data-change="one" data-n="${p.n}"></label>`;
      const rec = await db.get('files', p.mine.f), u = URL.createObjectURL(rec.blob); urls.push(u);
      return `<button type="button" class="tile jthumb fslot has" data-action="sel" data-n="${p.n}" aria-pressed="${sel === p.n}" aria-label="${esc(label)} 고치기">${p.mine.v ? `<video src="${u}#t=${p.mine.s || 0.1}" preload="metadata" muted playsinline tabindex="-1"></video><span class="playb">${ic('play', 'sm')}</span>` : `<img src="${u}" alt="" style="object-position:50% ${(p.mine.y ?? 0.4) * 100}%">`}</button>`;
    }));
    return cells.join('');
  };
  const toolsHTML = () => {
    const m = s.p[sel]?.mine;
    if (!m) return '';
    const y = m.y ?? 0.4, on = (a, b) => y >= a && y < b;
    return `<div class="card flat stack" style="gap:10px"><b class="small">${esc(s.p[sel].label)}</b>
      <div><span class="lbl">잘릴 때 남길 부분</span><div class="seg"><button type="button" data-action="fy" data-v="0" aria-pressed="${on(0, 0.2)}">위</button><button type="button" data-action="fy" data-v="0.4" aria-pressed="${on(0.2, 0.7)}">가운데</button><button type="button" data-action="fy" data-v="1" aria-pressed="${on(0.7, 2)}">아래</button></div></div>
      ${m.v ? '<div><label class="lbl" for="fe-start">시작 지점 <span data-v="start" class="num"></span></label><input id="fe-start" type="range" min="0" max="1" step="0.1" value="0" style="width:100%" data-change="start"></div>' : ''}
      <div class="row" style="gap:8px"><label class="btn sm line" style="cursor:pointer">${ic('camera', 'sm')}바꾸기<input type="file" accept="image/*,video/*" hidden data-change="one" data-n="${sel}"></label><button type="button" class="btn sm danger" data-action="drop">${ic('trash', 'sm')}빼기</button></div></div>`;
  };
  const count = () => `${s.p.filter((p) => p.mine).length} / ${s.p.length}`;
  const hasEdit = () => Object.keys(editOf(id).t || {}).length > 0;

  sheet.open(`<div class="row sp" style="margin-bottom:8px"><div class="grow"><b style="font-size:16px">${s.no} ${esc(name)}</b><div class="tiny muted">${esc(s.sec.name)} · ${range(s)} · ${esc(desc)}</div></div><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <canvas class="fcanvas" width="${W}" height="${H}"></canvas>
    <div class="stack" style="gap:14px;margin-top:12px">
      <section><div class="row sp" style="margin-bottom:6px"><b class="small">사진·동영상 <span class="muted num" data-v="count">${count()}</span></b><label class="btn sm soft" style="cursor:pointer">${ic('camera', 'sm')}여러 장 올리기<input type="file" accept="image/*,video/*" multiple hidden data-change="many"></label></div>
        <div class="photos" data-v="slots">${await slotsHTML()}</div>
        <div class="tiny muted" style="margin-top:6px">${s.p.every((p) => p.optional) && s.type !== 'heart' ? '넣지 않으면 기본 배경으로 나와요' : '비워 두면 다른 자리에 올린 사진으로 채워요'}</div></section>
      <div data-v="tools"></div>
      <section class="stack" style="gap:10px"><div class="row sp"><b class="small">글</b><button type="button" class="btn sm line" data-action="undo" ${hasEdit() ? '' : 'disabled'}>처음 글로</button></div>
        ${fields.map(([k, label, long]) => `<div class="field"><label class="lbl" for="fe-${k}">${esc(label)}</label>${long ? `<textarea class="inp" id="fe-${k}" data-k="${k}" rows="3" style="min-height:0">${esc(s[k] ?? '')}</textarea>` : `<input class="inp" id="fe-${k}" data-k="${k}" value="${esc(s[k] ?? '')}" autocomplete="off">`}</div>`).join('')}</section>
      <div class="grid2"><button type="button" class="btn line" data-action="move" data-v="-1" ${idx ? '' : 'disabled'}>이전 템플릿</button><button type="button" class="btn line" data-action="move" data-v="1" ${idx < total - 1 ? '' : 'disabled'}>다음 템플릿</button></div>
      <button type="button" class="btn block" data-action="close">완료</button>
      <div class="tiny muted" style="text-align:center;margin-top:-6px">고친 내용은 바로 저장돼요</div></div>`, {
    actions: {
      async sel(el) { const n = Number(el.dataset.n); sel = sel === n ? -1 : n; await drawSlots(); },
      async fy(el) { await patch(sel, { y: Number(el.dataset.v) }); },
      async drop() {
        const e = editOf(id), p = { ...e.p }, gone = p[sel]?.f; delete p[sel];
        await saveEdit(id, { ...e, p }); if (gone) await db.delete('files', gone);
        sel = -1; await refresh();
      },
      async undo(el) {
        clearTimeout(saveTimer); await saveEdit(id, { ...editOf(id), t: {} }); dirty = true; await refresh(); el.disabled = true;
        root.querySelectorAll('[data-k]').forEach((i) => { i.value = s[i.dataset.k] ?? ''; });
      },
      async move(el) { await flush(); openFilmEditor(idx + Number(el.dataset.v), onClose); },
    },
    changes: {
      one: (el) => add([...el.files].slice(0, 1), [{ scene: s, n: Number(el.dataset.n) }]),
      many: (el) => add([...el.files], s.p.filter((p) => !p.mine).map((p) => ({ scene: s, n: p.n }))),
      start: (el) => patch(sel, { s: Number(el.value) }),
    },
  });

  const root = document.querySelector('#sheet .in'), canvas = root.querySelector('canvas'), g = canvas.getContext('2d', { alpha: false });
  root.scrollTop = 0;

  async function add(files, targets) {
    if (!files.length || busy) return;
    if (!targets.length) { toast('빈 자리가 없어요. 사진을 눌러 바꿔 주세요.'); return; }
    busy = true;
    const label = root.querySelector('[data-v="count"]');
    try { tellResult(await putFiles(files, targets, (n, all) => { label.textContent = `넣는 중 ${n} / ${all}`; })); } finally { busy = false; }
    await refresh();
  }
  async function patch(n, more) { const e = editOf(id); await saveEdit(id, { ...e, p: { ...e.p, [n]: { ...e.p[n], ...more } } }); await refresh(); }
  async function drawSlots() {
    const html = await slotsHTML();
    if (!root.isConnected) return;
    root.querySelector('[data-v="slots"]').innerHTML = html;
    root.querySelector('[data-v="count"]').textContent = count();
    root.querySelector('[data-v="tools"]').innerHTML = toolsHTML();
    const bar = root.querySelector('#fe-start'), v = root.querySelector('.fslot[aria-pressed="true"] video');
    if (bar && v) {
      const say = () => { root.querySelector('[data-v="start"]').textContent = `${Number(bar.value).toFixed(1)}초`; };
      const ready = () => { const len = Number.isFinite(v.duration) ? v.duration : 0; bar.max = Math.max(0, len - 0.5).toFixed(1); bar.value = s.p[sel].mine.s || 0; say(); };
      if (v.readyState) ready(); else v.addEventListener('loadedmetadata', ready, { once: true });
      bar.addEventListener('input', () => { v.currentTime = Number(bar.value); say(); });
    }
  }
  async function refresh() { // 사진이 바뀌면 미리보기를 다시 준비해요
    dirty = true;
    have = await fileIds();
    const next = createFilm(have, 640);
    await next.load([idx]);
    if (!root.isConnected) { next.dispose(); return; }
    film.dispose(); film = next; s = film.scenes[idx]; began = performance.now();
    await drawSlots();
  }
  const flush = async () => { if (!saveTimer) return; clearTimeout(saveTimer); saveTimer = 0; await saveText(); };
  async function saveText() {
    const e = editOf(id), t = { ...e.t };
    root.querySelectorAll('[data-k]').forEach((i) => { if (i.dataset.changed) t[i.dataset.k] = i.value; });
    await saveEdit(id, { ...e, t }); loadFonts([s]);
  }
  root.addEventListener('input', (ev) => {
    const k = ev.target.dataset.k;
    if (!k) return;
    ev.target.dataset.changed = '1'; s[k] = ev.target.value; dirty = true;
    root.querySelector('[data-action="undo"]').disabled = false;
    clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = 0; saveText(); }, 350);
  });

  await Promise.all([loadFonts([s]), film.load([idx])]);
  began = performance.now();
  let drawn = 0;
  const step = (now) => {
    if (!root.isConnected) { // 창이 닫혔어요
      flush(); film.dispose(); freeUrls();
      if (!sheet.isOpen && dirty) { dirty = false; onClose?.(); }
      return;
    }
    if (now - drawn > 30) {
      drawn = now;
      const len = s.t1 - s.t0, t = ((now - began) / 1000) % (len + 0.8); // 끝 화면에서 잠깐 쉬었다가 다시
      film.draw(g, s, Math.min(t, len - 0.01)); film.playVideos(s, t < len);
    }
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
