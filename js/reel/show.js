// 장면 시간표를 화면과 소리로 틀어요. 화면으로 바로 보기와 파일로 만들기가 같은 길을 써요.
// 시간은 소리 장치의 시계를 따라가요. 그래서 그리기가 늦어도 목소리와 노래가 어긋나지 않아요.
import { db } from '../db.js';
import { TYPES } from '../lib/video.js';
import { DRAW, finish, W, H } from './draw.js';
import { fixMp4 } from '../lib/mp4.js';

export { W, H };
const keyOf = (q) => `${q.m.f}@${q.m.s}`;
const srcs = (s) => [...s.shots, ...(s.again || [])].filter((q) => q.m);
const FONTS = 'https://fonts.googleapis.com/css2?family=Nanum+Myeongjo:wght@700;800&family=IBM+Plex+Mono:wght@700&display=swap';
let link = null;
async function loadFonts(scenes) { // 한글 글꼴은 쓰는 글자만 받아 와요. 인터넷이 없으면 기본 글꼴로 나와요
  link ??= new Promise((ok) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.onload = l.onerror = ok; l.href = FONTS; document.head.append(l); setTimeout(ok, 4000); });
  await link;
  const chars = JSON.stringify(scenes.map((s) => [s.title, s.text, s.part, s.sub, s.lines, s.names, s.roll, s.shots.map((q) => q.v || q.p)])) + '그때지금영상사진소리살림0123456789';
  await Promise.race([Promise.allSettled(['800 40px "Nanum Myeongjo"', '700 40px "Nanum Myeongjo"', '500 30px "Noto Sans KR"', '700 40px "IBM Plex Mono"'].map((f) => document.fonts.load(f, chars))), new Promise((r) => setTimeout(r, 5000))]);
}

export function createShow({ scenes, end }) {
  const cache = new Map(); // 파일@시작지점 → { item, done }
  let closed = false, pics = null;

  async function open(q) {
    const rec = await db.get('files', q.m.f);
    if (!rec) return null;
    if (!q.m.v) { const b = await createImageBitmap(rec.blob); return { src: b, drop: () => b.close() }; }
    const v = document.createElement('video'), url = URL.createObjectURL(rec.blob);
    v.muted = v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
    document.body.append(v);
    await new Promise((ok) => { v.onloadeddata = ok; v.onerror = ok; setTimeout(ok, 8000); v.src = url; v.load(); v.play().then(() => v.pause()).catch(() => {}); });
    if (q.m.s) await new Promise((ok) => { v.onseeked = ok; setTimeout(ok, 2500); v.currentTime = q.m.s; });
    return { src: v, video: v, drop() { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); URL.revokeObjectURL(url); } };
  }
  async function loadPics(s) { // 사진 미션 모음은 작게 줄여서 들고 있어요
    pics ??= (async () => { const out = []; for (const f of s.pics) { try { const rec = await db.get('files', f); out.push(await createImageBitmap(rec.blob, { resizeWidth: 260, resizeQuality: 'medium' })); } catch { /* 읽지 못한 사진은 건너뛰어요 */ } } return out; })();
    const got = await pics; s.shots.forEach((q) => { if (q.many) q.pics = got; });
  }
  const load = (idxs) => Promise.all(idxs.filter((i) => scenes[i]).flatMap((i) => [scenes[i].pics?.length ? loadPics(scenes[i]) : null, ...srcs(scenes[i]).map((q) => {
    const key = keyOf(q);
    if (!cache.has(key)) { const e = {}; e.ready = open(q).catch(() => null).then((it) => { e.done = true; if (e.dead || closed) it?.drop(); else e.item = it; }); cache.set(key, e); }
    return cache.get(key).ready;
  })]));
  const ready = (i) => !scenes[i] || srcs(scenes[i]).every((q) => cache.get(keyOf(q))?.done);
  function release(keepIdxs) {
    const keep = new Set(keepIdxs.filter((i) => scenes[i]).flatMap((i) => srcs(scenes[i]).map(keyOf)));
    for (const [k, e] of cache) if (!keep.has(k)) { e.dead = true; e.item?.drop(); cache.delete(k); }
  }
  const sceneAt = (T) => scenes.find((s) => T < s.t1) || scenes.at(-1);
  const near = (i) => [i, i + 1, i + 2];

  let wants = [], speaker = false;
  function render(g, T) {
    const s = sceneAt(T), t = T - s.t0;
    for (const q of [...s.shots, ...(s.again || [])]) { q.src = q.m ? cache.get(keyOf(q))?.item?.src || null : null; q.from = q.m?.s || 0; q.want = null; }
    g.save(); g.fillStyle = '#000'; g.fillRect(0, 0, W, H); DRAW[s.type](g, t, s, s.sec); g.restore(); finish(g, T, s, t, s.sec);
    wants = [...s.shots, ...(s.again || [])].filter((q) => q.want).map((q) => [keyOf(q), { ...q.want, loud: !!q.loud }]);
    return s;
  }
  // 지금 화면에 나오는 동영상만 틀고, 시각이 어긋나면 맞춰요
  function sync(playing) {
    const now = new Map(); wants.forEach(([k, w]) => { if (!now.has(k) || w.on) now.set(k, w); });
    for (const [k, e] of cache) {
      const v = e.item?.video, w = now.get(k);
      if (!v) continue;
      if (!w) { if (!v.paused) v.pause(); continue; }
      const to = Math.min(w.time, (v.duration || 1e9) - 0.05), run = playing && w.on && to < (v.duration || 1e9) - 0.1;
      if (!v.seeking && Math.abs(v.currentTime - to) > (run ? 0.3 : 0.05)) v.currentTime = to;
      const mute = !(speaker && run && w.loud); if (v.muted !== mute) v.muted = mute;
      if (run && v.paused) v.play().catch(() => { v.muted = true; v.play().catch(() => {}); }); if (!run && !v.paused) v.pause();
    }
  }
  // 건너뛴 자리의 화면이 나올 때까지 기다려요 (멈춘 화면을 보여 줄 때)
  const settle = () => Promise.all([...cache.values()].map((e) => e.item?.video).filter((v) => v?.seeking).map((v) => new Promise((ok) => { v.addEventListener('seeked', ok, { once: true }); setTimeout(ok, 2500); })));
  return { settle, set speaker(on) { speaker = on; }, scenes, end, load, ready, release, render, sync, sceneAt, near, fonts: () => loadFonts(scenes), dispose() { closed = true; release([]); pics?.then((l) => l.forEach((b) => b.close())); } };
}

// 목소리와 노래를 미리 풀어 둬요. 노래가 없으면 다른 영상의 원래 소리도 써요.
export async function openSound(audio, show, songBlob, signal, onStep) {
  const parts = [], silent = []; let song = null;
  if (songBlob) { try { song = await audio.decodeAudioData(await songBlob.arrayBuffer()); } catch { throw new Error('이 노래 파일은 읽을 수 없어요. mp3 나 m4a 파일을 골라 주세요.'); } }
  const jobs = [];
  for (const s of show.scenes) {
    let at = s.t0 + (s.type === 'pair' ? 2 : s.type === 'thennow' ? 1.7 : 0);
    for (const q of s.shots) { const len = s.type === 'thennow' ? s.sec - 1.7 : q.sec; if (q.m?.v && (q.mic || (!song && s.type !== 'credits'))) jobs.push({ q, at, len }); if (q.v) at += len; }
  }
  for (const [i, { q, at, len }] of jobs.entries()) {
    if (signal?.aborted) return null;
    onStep?.(i + 1, jobs.length);
    try {
      const full = await audio.decodeAudioData(await (await db.get('files', q.m.f)).blob.arrayBuffer()), from = Math.floor(q.m.s * full.sampleRate), n = Math.min(full.length - from, Math.ceil(len * full.sampleRate));
      if (n <= 0) continue;
      const cut = audio.createBuffer(full.numberOfChannels, n, full.sampleRate); // 쓰는 만큼만 남겨서 메모리를 아껴요
      for (let c = 0; c < full.numberOfChannels; c++) cut.copyToChannel(full.getChannelData(c).subarray(from, from + n), c);
      parts.push({ at, cut, mic: q.mic });
    } catch { q.loud = !!q.mic; if (q.mic) silent.push(q.v); } // 소리를 따로 풀지 못하면 동영상에서 바로 들려줘요
  }
  const talks = show.scenes.filter((s) => s.shots.some((q) => q.mic && q.m)), LOW = 0.2;
  let nodes = [];
  return {
    silent,
    start(out, when, T) { // T 초 지점부터 when 시각에 맞춰 틀어요
      const add = (buffer, at, off, vol, loop) => { const n = audio.createBufferSource(), v = audio.createGain(); n.buffer = buffer; n.loop = !!loop; n.connect(v).connect(out); v.gain.setValueAtTime(vol, when); n.start(at, off); nodes.push(n); return v; };
      for (const p of parts) { const end = p.at + p.cut.duration; if (end > T + 0.05) add(p.cut, when + Math.max(0, p.at - T), Math.max(0, T - p.at), p.mic ? 1 : 0.7); }
      if (!song) return;
      const isTalk = (x) => talks.some((s) => x >= s.t0 && x < s.t1), v = add(song, when, T % song.duration, isTalk(T) ? LOW : 1, true).gain;
      const go = (x, a, b, d) => { if (x > T) { v.setValueAtTime(a, when + x - T); v.linearRampToValueAtTime(b, when + x - T + d); } };
      let low = isTalk(T); // 말하는 장면에서는 노래를 줄였다가 다시 키워요
      for (const s of show.scenes) { const t = talks.includes(s); if (t !== low && s.t0 > T) { go(s.t0, low ? LOW : 1, t ? LOW : 1, 0.5); low = t; } }
      go(show.end - 2, low ? LOW : 1, 0, 1.9);
    },
    stop() { nodes.forEach((n) => { try { n.stop(); } catch { /* 이미 끝남 */ } }); nodes = []; },
  };
}

// from 초부터 틀어요. signal 로 멈추면 멈춘 시각을 돌려줘요. onHold(true/false) 는 다음 장면을 읽느라 쉬는 동안 불려요
export async function play({ show, sound, g, audio, out, from = 0, signal, onTick, onHold }) {
  await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 1500))]);
  if (audio.state !== 'running') throw new Error('소리를 켤 수 없어요. 다시 한번 눌러 주세요.');
  let at = show.sceneAt(from).idx, T = from, holding = false;
  await show.load(show.near(at));
  if (signal.aborted) return T;
  const t0 = audio.currentTime + 0.08;
  show.speaker = out === audio.destination;
  sound?.start(out, t0, from);
  const rest = async (job) => { holding = true; onHold?.(true); show.sync(false); await audio.suspend(); await job; if (!signal.aborted && !document.hidden) { await audio.resume(); onHold?.(false); } holding = false; };
  const onSee = () => { if (document.hidden) rest(null); else if (!holding && audio.state !== 'running') audio.resume().then(() => onHold?.(false)); }; // 다른 앱에 다녀오면 멈춘 곳부터 이어서
  document.addEventListener('visibilitychange', onSee);
  try {
    await new Promise((resolve, reject) => {
      const step = () => {
        try {
          if (signal.aborted) { clearInterval(id); resolve(); return; }
          if (holding || audio.state !== 'running') return;
          T = from + Math.max(0, audio.currentTime - t0);
          const next = show.sceneAt(T).idx;
          if (!show.ready(next)) { rest(show.load([next])); return; }
          const s = show.render(g, Math.min(T, show.end - 0.01));
          show.sync(true);
          if (s.idx !== at) { at = s.idx; show.release([at - 1, ...show.near(at)]); show.load(show.near(at)); }
          onTick?.(T, s);
          if (T >= show.end) { clearInterval(id); resolve(); }
        } catch (err) { clearInterval(id); reject(err); }
      };
      const id = setInterval(step, 1000 / 30); step();
    });
  } finally { document.removeEventListener('visibilitychange', onSee); sound?.stop(); show.sync(false); }
  return Math.min(T, show.end);
}

const FILE_TYPES = ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', ...TYPES];
// 틀면서 그대로 녹화해 파일로 만들어요. 길이만큼 걸리고, 휴대폰 밖으로 나가지 않아요.
export async function record({ canvas, show, song, audio, signal, onStep, onTick }) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { alpha: false }), dest = audio.createMediaStreamDestination(), quiet = audio.createConstantSource();
  quiet.offset.value = 0; quiet.connect(dest); quiet.start(); // 소리 트랙이 비면 녹화가 멈춰서 무음을 계속 흘려요
  const [sound] = await Promise.all([openSound(audio, show, song, signal, onStep), show.fonts(), show.load(show.near(0))]);
  if (signal.aborted) return null;
  show.render(g, 0);
  const stream = canvas.captureStream(30); dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const mimeType = FILE_TYPES.find((t) => MediaRecorder.isTypeSupported(t)), chunks = [];
  const rec = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 7_000_000, audioBitsPerSecond: 192_000 });
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise((ok, no) => { rec.onstop = ok; rec.onerror = (e) => no(e.error || new Error('녹화하지 못했어요.')); });
  rec.start(1000);
  try { await play({ show, sound, g, audio, out: dest, signal, onTick, onHold: (on) => { if (on && rec.state === 'recording') rec.pause(); if (!on && rec.state === 'paused') rec.resume(); } }); } finally { if (rec.state !== 'inactive') rec.stop(); quiet.stop(); stream.getTracks().forEach((t) => t.stop()); }
  if (signal.aborted) return null;
  await stopped;
  const type = (rec.mimeType || mimeType || 'video/webm').split(';')[0];
  return { blob: await fixMp4(new Blob(chunks, { type })), type, ext: type === 'video/mp4' ? 'mp4' : 'webm', skipped: 0, silent: sound.silent };
}
