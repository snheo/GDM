// 나만 보는 화면: 미션에서 찍은 것을 모아 한 편으로 보여 주고, 틀거나 파일로 만들어요.
// 이름과 구성은 데이터(설정 'reel')에 있어요. 관리자 창에서 켠 동안만 메뉴에서 들어올 수 있어요.
import { db } from '../db.js';
import { store } from '../store.js';
import { ic } from '../icons.js';
import { nav } from '../nav.js';
import { header } from '../components/header.js';
import { segment } from '../components/segment.js';
import { sheet, toast } from '../ui.js';
import { openRecorder } from '../components/videoMaker.js';
import { canMakeVideo } from '../lib/video.js';
import { keepFile, missionsOf } from '../lib/missions.js';
import { md, esc } from '../utils.js';
import { buildShow, counts, cutOf, fileIds, missionPhotos, outline, ownOf, reel, saveCut, saveOwn, saveText, SONG } from '../reel/project.js';
import { createShow, openSound, play, record, W, H } from '../reel/show.js';

let mode = null, later = false, have = new Set(), song = null, player = null, urls = [];
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const long = (s) => `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초`;
const urlOf = (blob) => { const u = URL.createObjectURL(blob); urls.push(u); return u; };
const plan = () => buildShow(have, { all: mode === 'all', later });
const newAudio = () => { const a = new (window.AudioContext || window.webkitAudioContext)(); a.resume(); return a; }; // 버튼을 누른 바로 그때 만들어야 아이폰에서도 소리가 나요

// 이 자리는 며칠의 어떤 미션에서 오는지
function questOf(q) {
  const id = q.from?.split('#')[0];
  for (const d of store.trip()?.days || []) { const m = missionsOf(d).find((x) => x.mid === id); if (m) return `${md(d.date)} 미션`; }
  return '미션';
}

async function thumb(q) { const f = await db.get('files', q.m.f); return q.m.v ? `<video src="${urlOf(f.blob)}#t=${q.m.s || 0.1}" preload="metadata" muted playsinline tabindex="-1"></video>` : `<img src="${urlOf(f.blob)}" alt="">`; }

// ───── 미리보기 ─────
function startPreview(box) {
  const show = createShow(plan()), canvas = box.querySelector('canvas'), g = canvas.getContext('2d', { alpha: false });
  const btn = box.querySelector('[data-v="play"]'), bar = box.querySelector('input'), time = box.querySelector('[data-v="time"]');
  let T = 0, stop = null, audio = null, sound = null, closed = false, asked = 0;
  canvas.width = W; canvas.height = H; bar.max = show.end;
  const say = () => { bar.value = T; time.textContent = `${clock(T)} / ${clock(show.end)}`; };
  const still = async () => { // 멈춘 화면. 동영상은 건너뛴 자리의 그림이 조금 늦게 나와서 몇 번 다시 그려요
    const my = ++asked, i = show.sceneAt(T).idx, gone = () => closed || my !== asked || !!stop, draw = () => show.render(g, Math.min(T, show.end - 0.01));
    show.release(show.near(i)); await show.load([i]); if (gone()) return;
    draw(); say(); show.sync(false); await show.settle();
    for (const ms of [0, 120, 350]) { await new Promise((r) => setTimeout(r, ms)); if (gone()) return; draw(); }
  };
  const pause = () => { stop?.abort(); };
  btn.addEventListener('click', async () => {
    if (stop) { pause(); return; }
    stop = new AbortController(); const mine = stop;
    audio ??= newAudio(); audio.resume(); box.classList.add('on'); time.textContent = '준비 중…';
    try {
      await show.fonts();
      if (!sound) { sound = await openSound(audio, show, song?.blob, mine.signal); if (sound?.silent.length) toast(`소리를 따로 읽지 못한 영상: ${sound.silent.join(', ')}`); }
      if (!mine.signal.aborted) T = await play({ show, sound, g, audio, out: audio.destination, from: T >= show.end - 0.2 ? 0 : T, signal: mine.signal, onTick: (t) => { T = t; say(); } });
    } catch (err) { console.error(err); toast(err.message); }
    stop = null; box.classList.remove('on'); if (!closed) say();
  });
  bar.addEventListener('input', () => { pause(); T = Math.min(Number(bar.value), show.end - 0.05); setTimeout(still, 0); });
  (async () => { await show.fonts(); if (closed) return; T = Math.min(show.scenes.find((s) => s.type === 'title')?.t1 - 0.6 || 0, show.end); await still(); T = 0; say(); })();
  return { pause, close() { closed = true; pause(); show.dispose(); audio?.close().catch(() => {}); } };
}

// ───── 큰 화면으로 틀기: 휴대폰을 세워 들고 있어도 가로로 꽉 차게 돌려요 ─────
function openScreen() {
  const audio = newAudio(), el = document.createElement('div'), show = createShow(plan());
  player?.pause();
  el.className = 'cine'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', reel().name);
  el.innerHTML = `<canvas width="${W}" height="${H}"></canvas><p>준비 중…</p><div class="cmenu" hidden><button class="btn" data-v="go">이어서 보기</button><button class="btn line" data-v="again">처음부터</button><button class="btn line" data-v="close">닫기</button></div>`;
  document.body.append(el);
  const canvas = el.querySelector('canvas'), g = canvas.getContext('2d', { alpha: false }), menu = el.querySelector('.cmenu'), msg = el.querySelector('p');
  let T = 0, stop = new AbortController(), sound = null, lock = null, closed = false;
  const fit = () => { const vw = window.innerWidth, vh = window.innerHeight, turn = vh > vw, w = Math.min(turn ? vh : vw, (turn ? vw : vh) * W / H); canvas.style.width = `${w}px`; canvas.style.height = `${w * H / W}px`; for (const [x, move] of [[canvas, true], [menu, true], [msg, true]]) if (move) x.style.transform = `translate(-50%,-50%)${turn ? ' rotate(90deg)' : ''}`; };
  const close = () => { if (closed) return; closed = true; stop.abort(); window.removeEventListener('resize', fit); window.removeEventListener('hashchange', close); lock?.release().catch(() => {}); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); show.dispose(); audio.close().catch(() => {}); el.remove(); };
  const run = async (from) => {
    menu.hidden = true; stop = new AbortController(); const mine = stop;
    try { T = await play({ show, sound, g, audio, out: audio.destination, from, signal: mine.signal, onTick: (t) => { T = t; } }); } catch (err) { console.error(err); toast(err.message); close(); return; }
    if (!closed && mine.signal.aborted) { menu.hidden = false; menu.querySelector('[data-v="go"]').hidden = T >= show.end - 0.3; }
  };
  fit(); window.addEventListener('resize', fit); window.addEventListener('hashchange', close);
  el.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {});
  navigator.wakeLock?.request('screen').then((l) => { if (closed) l.release(); else lock = l; }).catch(() => {});
  el.addEventListener('click', (e) => {
    const v = e.target.dataset.v;
    if (v === 'close') close(); else if (v === 'go') run(T); else if (v === 'again') run(0);
    else if (menu.hidden && T >= show.end - 0.05) { menu.hidden = false; menu.querySelector('[data-v="go"]').hidden = true; } else if (menu.hidden) stop.abort();
  });
  (async () => {
    try { [sound] = await Promise.all([openSound(audio, show, song?.blob, stop.signal, (n, all) => { msg.textContent = `준비 중… ${n} / ${all}`; }), show.fonts()]); } catch (err) { toast(err.message); close(); return; }
    if (closed) return;
    if (stop.signal.aborted) { msg.textContent = ''; close(); return; }
    msg.remove(); run(0);
  })();
}

function openMake() {
  const { end } = plan();
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">파일로 만들기</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="stack" style="gap:12px"><div class="card flat small" style="line-height:1.7">길이 ${long(end)} · 가로 영상<br>노래: ${song ? esc(song.name) : '없음 (영상의 원래 소리만 나와요)'}</div>
      <div class="small muted">틀면서 녹화해서 ${long(end)} 걸려요. 그동안 화면을 켜 두세요. 바로 트는 것은 파일로 만들지 않아도 돼요.</div>
      ${canMakeVideo() ? `<button class="btn block" data-action="make">${ic('film', 'sm')}만들기 시작</button>` : '<div class="small muted">이 브라우저에서는 파일을 만들 수 없어요. 크롬이나 사파리 최신 버전에서 열어 주세요.</div>'}</div>`, {
    actions: { make() {
      const audio = newAudio(), show = createShow(plan());
      sheet.close(); player?.pause();
      openRecorder({ audio, name: reel().file, wide: true, make: ({ canvas, signal, step }) => record({ canvas, show, song: song?.blob, audio, signal, onStep: (n, all) => step(`소리 준비 ${n} / ${all}`), onTick: (T) => step(`${clock(Math.min(T, show.end))} / ${clock(show.end)}`) }).finally(() => show.dispose()) });
    } },
  });
}

// ───── 장면 하나 고치기: 글, 영상의 쓸 부분, 직접 넣는 파일 ─────
const TALK = ['line', 'pair', 'cameo', 'voice'];
async function openScene(id) {
  const find = () => outline(have).flatMap((a) => a.scenes).find((x) => x.id === id);
  const body = async () => {
    const s = find(), built = buildShow(have, { all: true, later: true }).scenes.find((x) => x.id === id);
    const shots = await Promise.all(s.shots.filter((q) => !q.many).map(async (q) => {
      const sec = built.shots.find((x) => x.id === q.id)?.sec || 0, d = q.m?.d || 0, talk = TALK.includes(s.type), room = Math.max(0, d - (talk ? 1 : Math.min(sec, d)));
      const pick = `<label class="btn sm line" style="cursor:pointer">${ic('camera', 'sm')}${q.m ? '바꾸기' : q.v ? '영상 넣기' : '사진 넣기'}<input type="file" accept="${q.v ? 'video/*' : 'image/*'}" hidden data-change="own" data-id="${q.id}"></label>`;
      return `<div class="card flat stack" style="gap:8px"><div class="row" style="gap:10px"><span class="mshot">${q.m ? await thumb(q) : ic(q.v ? 'film' : 'camera', 'sm')}</span><div class="grow"><b class="small">${esc(q.v || q.p)}</b><div class="tiny muted">${q.from ? `${questOf(q)}에서 ${q.m ? '가져왔어요' : '넣으면 들어와요'}` : '내가 직접 넣는 자리'}${d ? ` · ${d.toFixed(1)}초짜리` : ''}</div></div>${q.from ? '' : pick}</div>
        ${q.m?.v && room > 0.3 ? `<label class="tiny">시작 <output class="num">${q.m.s.toFixed(1)}</output>초<input type="range" min="0" max="${room.toFixed(1)}" step="0.1" value="${q.m.s}" style="width:100%" data-change="from" data-id="${q.id}"></label>` : ''}
        ${q.m?.v && talk && d > 2 ? `<label class="tiny">길이 <output class="num">${sec.toFixed(1)}</output>초<input type="range" min="1" max="${Math.min(20, d - q.m.s).toFixed(1)}" step="0.1" value="${sec.toFixed(1)}" style="width:100%" data-change="len" data-id="${q.id}"></label>` : ''}
        ${q.m && !q.from ? `<button class="btn sm danger" style="align-self:flex-start" data-action="drop" data-id="${q.id}">${ic('trash', 'sm')}빼기</button>` : ''}</div>`;
    }));
    return `${shots.join('')}
      ${s.shots.some((q) => q.many) ? `<div class="card flat small">사진 미션과 기념 미션에 넣은 사진 ${missionPhotos(have).length}장이 저절로 들어가요.</div>` : ''}
      ${(s.fields || []).map(([k, label, many]) => `<div class="field"><label class="lbl" for="rf-${k}">${esc(label)}</label>${many ? `<textarea class="inp" id="rf-${k}" rows="2" style="min-height:0" data-change="text" data-k="${k}">${esc(s[k] || '')}</textarea>` : `<input class="inp" id="rf-${k}" value="${esc(s[k] || '')}" autocomplete="off" data-change="text" data-k="${k}">`}</div>`).join('')}
      ${s.game && !s.text && store.setting('extraGame')?.word ? `<div class="tiny muted">비워 두면 게임에 적은 “${esc(store.setting('extraGame').word)}”이 들어가요.</div>` : ''}
      ${!s.shots.length && !s.fields ? '<div class="small muted">고칠 것이 없는 장면이에요.</div>' : ''}`;
  };
  const s0 = find();
  const paint = async () => { const html = await body(), b = document.getElementById('rbody'); if (b) b.innerHTML = html; };
  const changed = async () => { have = await fileIds(); await paint(); nav.rerender(); };
  const shotOf = (el) => find().shots.find((q) => q.id === el.dataset.id);
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${s0.no} ${esc(reel().kinds[s0.type])}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div><div class="stack" style="gap:12px"><div id="rbody" class="stack" style="gap:12px"></div><button class="btn block" data-action="close">완료</button></div>`, {
    mount: paint,
    actions: { async drop(el) { const x = ownOf(el.dataset.id); await saveOwn(el.dataset.id, {}); await db.delete('files', x.f); changed(); } },
    changes: {
      async text(el) { await saveText(id, { ...store.setting(`reel:t:${id}`), [el.dataset.k]: el.value }); nav.rerender(); },
      async own(el) { await putOwn(shotOf(el), el.files[0], el); changed(); },
      async from(el) { const { m } = shotOf(el), c = cutOf(el.dataset.id); await saveCut(el.dataset.id, { ...(c.f === m.f ? c : {}), f: m.f, s: Number(el.value) }); changed(); },
      async len(el) { const { m } = shotOf(el), c = cutOf(el.dataset.id); await saveCut(el.dataset.id, { ...(c.f === m.f ? c : {}), f: m.f, len: Number(el.value) }); changed(); },
    },
  });
  document.getElementById('rbody')?.addEventListener('input', (e) => { const o = e.target.closest('label')?.querySelector('output'); if (o) o.textContent = Number(e.target.value).toFixed(1); });
}

async function putOwn(q, file, el) {
  if (!file) return;
  el.closest('label').classList.add('busy');
  try {
    if (!file.type.startsWith(q.v ? 'video/' : 'image/')) throw new Error(q.v ? '동영상을 골라 주세요' : '사진을 골라 주세요');
    const old = ownOf(q.id), kept = await keepFile(file, q.id, 'rl');
    await saveOwn(q.id, kept); if (old.f) await db.delete('files', old.f);
    toast('넣었어요');
  } catch (err) { console.error(err); toast(err.message); }
}

export default {
  id: 'reel', tab: 'more',

  async render() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    have = await fileIds(); song = await db.get('files', SONG);
    const r = reel(), n = counts(have, later), any = n.from[0] + n.own[0] > 0;
    mode ??= any ? 'real' : 'all';
    const { end } = plan(), used = new Set(plan().scenes.map((s) => s.id)), acts = outline(have).filter((a) => later || !a.later);
    const own = acts.flatMap((a) => a.scenes.flatMap((s) => s.shots.filter((q) => !q.from && !q.many).map((q) => ({ s, q }))));
    const tiles = await Promise.all(own.map(async ({ s, q }) => (q.m ? `<button class="mshot" data-action="scene" data-id="${s.id}">${await thumb(q)}<span>${esc(q.v || q.p)}</span></button>`
      : `<label class="mshot add">${ic(q.v ? 'film' : 'camera', 'sm')}<span>${esc(q.v || q.p)}</span><input type="file" accept="${q.v ? 'video/*' : 'image/*'}" data-change="own" data-id="${q.id}"></label>`)));
    const state = (s) => { const l = s.shots.filter((q) => !q.many), k = l.filter((q) => q.m).length; return !l.length ? '<span class="pill gray">글</span>' : `<span class="pill ${k ? '' : 'gray'} num">${k}/${l.length}</span>`; };
    return `${header(esc(r.name), { back: 'more' })}<div class="stack">
      <section class="fplay" id="rplay"><canvas></canvas><button class="fbig" data-v="play" aria-label="재생">${ic('play', 'lg')}</button><div class="fbar"><input type="range" min="0" step="0.1" value="0" aria-label="재생 위치"><span class="num tiny" data-v="time"></span></div></section>
      ${segment([['real', '찍은 것으로 보기'], ['all', '전체 틀 보기']], mode, 'view')}
      ${segment([['0', esc(r.shorter)], ['1', esc(r.longer)]], later ? '1' : '0', 'later')}
      <section class="card stack" style="gap:10px"><div class="row sp"><b>${long(end)}</b><span class="tiny muted">미션 영상 ${n.from[0]}/${n.from[1]} · 직접 넣는 것 ${n.own[0]}/${n.own[1]} · 사진 ${missionPhotos(have).length}장</span></div>
        <div class="row sp"><div class="grow"><b class="small">노래</b><div class="tiny muted">${song ? esc(song.name) : '고르지 않으면 영상의 원래 소리만 나와요'}</div></div><label class="btn sm line" style="cursor:pointer">${ic('note', 'sm')}${song ? '바꾸기' : '노래 고르기'}<input type="file" accept="audio/*,.mp3,.m4a,.wav" hidden data-change="song"></label></div>
        <button class="btn block" data-action="show">${ic('play', 'sm')}${esc(r.show)}</button><button class="btn line block" data-action="make">${ic('film', 'sm')}파일로 만들기</button></section>
      <section class="card"><b>내가 직접 넣을 것</b><div class="tiny muted" style="margin:2px 0 8px">미션 화면에는 나오지 않아요. 나머지는 미션에 넣은 영상이 저절로 들어와요.</div><div class="mshots" style="padding:0">${tiles.join('')}</div></section>
      ${acts.map((a) => `<section class="card"><b class="small">${esc(a.name)}</b><div class="mlist">${a.scenes.map((s) => `<button class="row rrow" data-action="scene" data-id="${s.id}"><span class="num tiny muted">${s.no}</span><span class="grow"><span class="small">${esc(r.kinds[s.type])}</span><span class="tiny muted">${esc(s.shots.map((q) => q.v || q.p).join(', ') || (s.title || '').replace(/\n/g, ' ') || '저절로 나와요')}${mode === 'real' && !used.has(s.id) ? ' · 비어 있어서 빠져요' : ''}</span></span>${state(s)}</button>`).join('')}</div></section>`).join('')}
    </div>`;
  },

  mount(el) { const box = el.querySelector('#rplay'); if (box) player = startPreview(box); },
  unmount() { player?.close(); player = null; },

  actions: {
    view(el) { mode = el.dataset.v; nav.rerender(); },
    later(el) { later = el.dataset.v === '1'; nav.rerender(); },
    scene(el) { player?.pause(); openScene(el.dataset.id); },
    show: openScreen, make: openMake,
  },
  changes: {
    async own(el) { const q = outline(have).flatMap((a) => a.scenes.flatMap((s) => s.shots)).find((x) => x.id === el.dataset.id); await putOwn(q, el.files[0], el); mode = 'real'; nav.rerender(); },
    async song(el) {
      const f = el.files[0]; if (!f) return;
      try { await db.put('files', { id: SONG, name: f.name, type: f.type, size: f.size, blob: f, updatedAt: Date.now() }); } catch { toast('노래를 저장하지 못했어요. 저장 공간을 확인해 주세요.'); return; }
      nav.rerender();
    },
  },
};
