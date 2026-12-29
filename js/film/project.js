// 여행 영상 한 편: 구성표(설정 'film') + 내가 쓴 글과 올린 사진(설정 'film:장면이름')을 합쳐서 화면에 그려요.
// 사진은 필요한 장면만 그때그때 읽고, 지나간 것은 비워서 휴대폰 메모리를 아껴요.
import { db } from '../db.js';
import { store } from '../store.js';
import { BEAT, W, H, out } from './base.js';
import { DRAW } from './templates.js';
import { KINDS } from './kinds.js';
import { tempPicture } from './temp.js';

const KEY = 'film:';
export const plan = () => store.setting('film');
export const editOf = (id) => store.setting(KEY + id) || {}; // { t: {글}, p: {자리번호: { f: 파일, v: 동영상인지, y: 보이는 부분, s: 동영상 시작 지점(초) }} }
export const saveEdit = (id, edit) => store.setSetting(KEY + id, edit);
export const fileIds = async () => new Set(await db.keys('files'));

const isOptional = (type) => type === 'opening' || type === 'words'; // 배경 사진은 없어도 돼요
const readSize = (s) => (s.type === 'heart' ? 260 : s.p.length > 4 ? 1000 : s.p.length > 2 ? 900 : 1280);

// 구성표를 장면 시간표로. have 는 이 기기에 있는 파일 id 모음이에요 (지워진 사진은 빈 자리로 봐요)
export function buildScenes(have) {
  const film = plan(), scenes = [];
  film.sections.forEach((sec, i) => {
    let b = sec.from;
    sec.scenes.forEach((base, j) => {
      const e = editOf(base.id), s = { ...base, ...e.t, film, sec, i, no: `${i + 1}-${j + 1}`, idx: scenes.length, first: !j, t0: b * BEAT };
      b += base.beats; s.t1 = b * BEAT;
      s.p = base.p.map((q, n) => {
        const [label, kind] = q.split('|'), mine = e.p?.[n], ok = mine && have.has(mine.f);
        return { n, label: label.replace('▶ ', ''), kind, wantVideo: q.startsWith('▶'), optional: isOptional(base.type) || base.type === 'heart', mine: ok ? mine : null, f: ok ? mine.f : null, v: ok && mine.v, s: ok ? mine.s || 0 : 0, fy: ok ? mine.y ?? 0.4 : 0.4 };
      });
      scenes.push(s);
    });
  });
  scenes.at(-1).t1 = film.end;
  fillEmpty(scenes);
  return scenes;
}

// 비어 있는 자리는 같은 구간의 다른 사진으로, 모자라면 다른 구간의 사진도 빌려 와요
function fillEmpty(scenes) {
  const slots = scenes.filter((s) => !isOptional(s.type)).flatMap((s) => s.p.map((p) => ({ p, i: s.i })));
  const photos = slots.filter(({ p }) => p.f && !p.v), all = photos.length ? photos : slots.filter(({ p }) => p.f);
  const next = {};
  for (const s of scenes) {
    if (isOptional(s.type) || !all.length) continue;
    const near = all.filter((x) => x.i === s.i), pool = s.type === 'heart' ? all : near.length >= s.p.length ? near : [...near, ...all.filter((x) => x.i !== s.i)];
    const used = new Set(s.p.map((p) => p.f).filter(Boolean));
    next[s.i] ??= near.length ? 0 : s.i * 7;
    s.p.forEach((p, n) => {
      if (p.f) return;
      let from = s.type === 'heart' ? pool[Math.floor(n * pool.length / s.p.length)] : pool[next[s.i]++ % pool.length];
      for (let k = 0; k < pool.length && used.has(from.p.f) && s.type !== 'heart'; k++) from = pool[next[s.i]++ % pool.length];
      used.add(from.p.f);
      Object.assign(p, { f: from.p.f, v: from.p.v, s: from.p.s, fy: from.p.fy, auto: true });
    });
  }
}

// ───── 임시 그림 ─────
const ART = new Set(['aurora', 'basketball', 'beach', 'cover', 'dance', 'departure', 'joshua', 'park', 'warner', 'wedding']);
const temps = new Map();
function tempFor(kind) {
  if (!temps.has(kind)) {
    if (ART.has(kind)) { const im = new Image(); im.src = `img/splash/${kind}.jpg`; temps.set(kind, { src: im, ready: im.decode().catch(() => {}) }); } else temps.set(kind, { src: tempPicture(kind), ready: null });
  }
  return temps.get(kind);
}

// ───── 글꼴 ─────
const FONT_CSS = 'https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@400;700&family=IBM+Plex+Mono:wght@400;700&family=Nanum+Pen+Script&display=swap';
let fontLink = null;
export async function loadFonts(scenes) { // 한글 글꼴은 쓰는 글자만 받아 와요
  fontLink ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = ok; l.href = FONT_CSS; document.head.append(l); setTimeout(ok, 5000); });
  await fontLink;
  const str = scenes.map((s) => KINDS[s.type][2].map(([k]) => s[k] || '').join('') + s.p.map((p) => p.label).join('')).join('') + '0123456789:~./ABCDEFGHIJKLMNOPQRSTUVWXYZ♥';
  const all = ['400 40px "Gowun Batang"', '700 40px "Gowun Batang"', '40px "Nanum Pen Script"', '400 40px "IBM Plex Mono"', '700 40px "IBM Plex Mono"', '500 20px "Noto Sans KR"'].map((f) => document.fonts.load(f, str));
  await Promise.race([Promise.allSettled(all), new Promise((r) => setTimeout(r, 6000))]);
}

const buf = document.createElement('canvas'), bg = buf.getContext('2d');

// limit: 사진을 읽을 때의 가장 긴 변 (작은 미리보기는 작게 읽어요)
export function createFilm(have, limit = 1280) {
  const scenes = buildScenes(have), cache = new Map();
  let closed = false;
  const keyOf = (s, p) => (p.v ? `v${p.f}` : `${p.f}@${Math.min(limit, readSize(s))}`);

  async function open(p, max) {
    const rec = await db.get('files', p.f);
    if (!rec) return null;
    if (p.v) {
      const v = document.createElement('video'), url = URL.createObjectURL(rec.blob);
      v.muted = v.loop = v.playsInline = true; v.preload = 'auto';
      v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.append(v);
      await new Promise((ok) => { v.onloadeddata = ok; v.onerror = ok; setTimeout(ok, 6000); v.src = url; v.load(); v.play().then(() => v.pause()).catch(() => {}); });
      if (p.s) await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 2000); v.currentTime = p.s; });
      return { src: v, video: v, drop() { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url); } };
    }
    const bmp = await createImageBitmap(rec.blob), k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    if (k === 1) return { src: bmp, drop: () => bmp.close() };
    const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
    return { src: c, drop() { c.width = c.height = 0; } };
  }

  // 장면에 필요한 사진을 읽어 둬요
  const load = (idxs) => Promise.all(idxs.filter((i) => scenes[i]).flatMap((i) => scenes[i].p.map((p) => {
    const s = scenes[i];
    if (!p.f) return p.optional && s.type !== 'heart' ? null : tempFor(p.kind || 'city').ready;
    const key = keyOf(s, p);
    if (!cache.has(key)) {
      const entry = { item: null, dead: false };
      entry.ready = open(p, Math.min(limit, readSize(s))).catch(() => null).then((it) => { entry.done = true; if (entry.dead || closed) it?.drop(); else entry.item = it; });
      cache.set(key, entry);
    }
    return cache.get(key).ready;
  })));
  // 장면의 사진을 다 읽었는지 (녹화할 때 덜 읽은 장면은 기다려요)
  const ready = (i) => !scenes[i] || scenes[i].p.every((p) => !p.f || cache.get(keyOf(scenes[i], p))?.done);
  function release(keepIdxs) {
    const keep = new Set(keepIdxs.filter((i) => scenes[i]).flatMap((i) => scenes[i].p.filter((p) => p.f).map((p) => keyOf(scenes[i], p))));
    for (const [key, e] of cache) if (!keep.has(key)) { e.dead = true; e.item?.drop(); cache.delete(key); }
  }

  const heartTemps = scenes.filter((s) => s.i < 7).flatMap((s) => s.p.map((p) => p.kind)).filter(Boolean);
  function draw(g, s, t) {
    s.p.forEach((p, n) => {
      if (p.f) { p.src = cache.get(keyOf(s, p))?.item?.src || null; p.temp = false; } else if (p.optional && s.type !== 'heart') p.src = null;
      else { p.src = tempFor(p.kind || heartTemps[Math.floor(n * heartTemps.length / s.p.length)] || 'city').src; p.temp = !!p.kind; }
    });
    g.save(); DRAW[s.type](g, t, s, s.sec.color, s.t1 - s.t0, s.idx); g.restore();
  }
  const sceneAt = (T) => scenes.find((s) => T < s.t1) || scenes.at(-1);

  function render(g, T) {
    const s = sceneAt(T), t = T - s.t0, prev = scenes[s.idx - 1], len = !prev || s.type === 'beat' ? 0 : s.first ? 0.7 : 0.35;
    draw(g, s, t);
    if (t >= len) return s;
    // 앞 장면의 끝 화면을 위에 덮고 걷어 내요. 구간이 바뀔 때는 하트 모양으로 열려요
    if (buf.width !== W) { buf.width = W; buf.height = H; }
    draw(bg, prev, prev.t1 - prev.t0);
    const k = t / len;
    g.save();
    if (s.first) {
      const r = k * k * 2300 + 1, p = new Path2D(), h = new Path2D(); p.rect(0, 0, W, H);
      h.moveTo(0, 0.62); h.bezierCurveTo(-1.15, -0.12, -0.62, -0.95, 0, -0.36); h.bezierCurveTo(0.62, -0.95, 1.15, -0.12, 0, 0.62);
      p.addPath(h, new DOMMatrix([r, 0, 0, r, W / 2, H / 2])); g.clip(p, 'evenodd'); g.drawImage(buf, 0, 0);
    } else if (s.idx % 2) { g.globalAlpha = 1 - k; g.drawImage(buf, 0, 0); } else g.drawImage(buf, -out(k) * W, 0);
    g.restore();
    return s;
  }

  // 올린 동영상은 자기 장면에서만 재생해요
  function playVideos(s, playing) {
    const now = new Map(playing && s ? s.p.filter((p) => p.v).map((p) => [keyOf(s, p), p.s || 0]) : []);
    for (const [key, e] of cache) {
      const v = e.item?.video;
      if (!v) continue;
      if (!now.has(key)) { if (!v.paused) v.pause(); continue; }
      if (e.scene !== s.idx) { e.scene = s.idx; v.currentTime = now.get(key); }
      if (v.paused) v.play().catch(() => {});
    }
  }

  return { scenes, load, ready, release, draw, render, sceneAt, playVideos, end: plan().end, dispose() { closed = true; release([]); } };
}

// 올린 수를 세요. 배경 사진과 하트처럼 비워도 되는 자리는 빼고 세요
export function countSlots(scenes) {
  const need = scenes.flatMap((s) => s.p).filter((p) => !p.optional);
  return { all: need.length, done: need.filter((p) => p.mine).length };
}
