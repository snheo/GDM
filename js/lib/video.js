// 여행 기록으로 동영상 만들기. 휴대폰 안에서만 만들고 어디에도 올리지 않아요.
// 화면(canvas)에 장면을 차례로 그리면서 그대로 녹화해요. 그래서 만드는 시간은 동영상 길이만큼 걸려요.
import { fixMp4 } from './mp4.js';

const W = 720, H = 1280, PAD = 64;
const TITLE_FONT = '"Do Hyeon", "Noto Sans KR", sans-serif';
const TEXT_FONT = '"Noto Sans KR", sans-serif';
const TITLE_SEC = 2.5, PHOTO_SEC = 3, FADE = 0.35;
const textSec = (lines) => Math.min(9, Math.max(3.5, lines.join('').length * 0.11));

export const canMakeVideo = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);

export const TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];

// 글을 화면 너비에 맞춰 줄로 나눠요. 띄어쓰기에서 끊고, 긴 낱말은 글자에서 끊어요.
function wrap(g, text, width) {
  const lines = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      if (g.measureText(line + word).width <= width) { line += word; continue; }
      if (line.trim()) { lines.push(line.trimEnd()); line = ''; }
      if (!word.trim()) continue;
      for (const ch of word) {
        if (g.measureText(line + ch).width > width) { lines.push(line); line = ''; }
        line += ch;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}

function backdrop(g) {
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#22264f'); bg.addColorStop(0.6, '#4a3f6e'); bg.addColorStop(1, '#8a6a86');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
}

// 사진·동영상 한 장면: 뒤는 흐리게 가득 채우고, 앞에 전체가 보이게 올려요
const blurry = document.createElement('canvas'); blurry.width = 27; blurry.height = 48;
function picture(g, source, sw, sh, zoom = 1) {
  if (!sw || !sh) return;
  const small = blurry.getContext('2d'), cover = Math.max(blurry.width / sw, blurry.height / sh);
  small.drawImage(source, (blurry.width - sw * cover) / 2, (blurry.height - sh * cover) / 2, sw * cover, sh * cover);
  g.imageSmoothingQuality = 'high';
  g.drawImage(blurry, 0, 0, W, H);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, W, H);
  const fit = Math.min(W / sw, H / sh) * zoom;
  g.drawImage(source, (W - sw * fit) / 2, (H - sh * fit) / 2, sw * fit, sh * fit);
}

// 장면이 시작하고 끝날 때 살짝 어두워져요
function fade(g, t, duration, fadeIn = true) {
  const a = Math.max(0, fadeIn ? 1 - t / FADE : 0, 1 - (duration - t) / FADE);
  if (a <= 0) return;
  g.fillStyle = `rgba(0,0,0,${Math.min(1, a)})`; g.fillRect(0, 0, W, H);
}

function titleScene(g, s) {
  g.font = `72px ${TITLE_FONT}`;
  const lines = wrap(g, s.title, W - PAD * 2).slice(0, 6);
  return { sec: TITLE_SEC, draw() {
    backdrop(g);
    g.textAlign = 'center'; g.textBaseline = 'middle';
    const top = H / 2 - (lines.length - 1) * 46;
    g.font = `72px ${TITLE_FONT}`; g.fillStyle = '#fff';
    lines.forEach((l, i) => g.fillText(l, W / 2, top + i * 92));
  } };
}

function textScenes(g, s) {
  g.font = `40px ${TEXT_FONT}`;
  const all = wrap(g, s.text, W - PAD * 2), pages = [];
  for (let i = 0; i < all.length; i += 14) pages.push(all.slice(i, i + 14));
  return pages.map((lines) => ({ sec: textSec(lines), draw() {
    backdrop(g);
    g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `40px ${TEXT_FONT}`;
    const top = H / 2 - (lines.length - 1) * 34;
    lines.forEach((l, i) => g.fillText(l, PAD, top + i * 68));
  } }));
}

// 고른 장면들이 대략 몇 초인지 (동영상 파일의 길이는 빼고)
export function roughSeconds(scenes) {
  return Math.round(scenes.reduce((n, s) => n + (s.type === 'title' ? TITLE_SEC : s.type === 'photo' ? PHOTO_SEC : s.type === 'text' ? textSec([s.text]) : 0), 0));
}

// 정해진 시간 동안(또는 done 이 참이 될 때까지) 1초에 30번 그려요
function run(duration, draw, signal, done) {
  return new Promise((resolve) => {
    const start = performance.now();
    const step = () => {
      const t = (performance.now() - start) / 1000;
      draw(Math.min(t, duration));
      if (signal.aborted || t >= duration || done?.()) { clearInterval(id); resolve(); }
    };
    const id = setInterval(step, 1000 / 30);
    step();
  });
}

const once = (el, name, ms = 8000) => new Promise((resolve) => {
  const end = () => { clearTimeout(t); el.removeEventListener(name, end); el.removeEventListener('error', end); resolve(); };
  const t = setTimeout(end, ms);
  el.addEventListener(name, end); el.addEventListener('error', end);
});

async function playClip(g, scene, audio, dest, keepSound, signal) {
  const v = document.createElement('video');
  const url = URL.createObjectURL(scene.blob);
  v.playsInline = true; v.preload = 'auto'; v.muted = !keepSound;
  v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
  document.body.appendChild(v);
  let node;
  try {
    const ready = once(v, 'loadeddata');
    v.src = url;
    await ready;
    if (!v.videoWidth) return false;
    if (keepSound) { node = audio.createMediaElementSource(v); node.connect(dest); }
    try { await v.play(); } catch { v.muted = true; await v.play(); }
    const limit = Number.isFinite(v.duration) ? v.duration + 3 : 600;
    await run(limit, () => picture(g, v, v.videoWidth, v.videoHeight), signal, () => v.ended || !!v.error);
    return true;
  } catch { return false; }
  finally { v.pause(); node?.disconnect(); v.remove(); URL.revokeObjectURL(url); }
}

// 제목·사진·내용 장면을 [{sec, draw}] 로. 읽지 못하는 사진은 빈 목록이에요.
async function stills(g, s) {
  if (s.type === 'title') return [titleScene(g, s)];
  if (s.type === 'text') return textScenes(g, s);
  try {
    const bmp = await createImageBitmap(s.blob);
    return [{ sec: PHOTO_SEC, draw: (t) => picture(g, bmp, bmp.width, bmp.height, 1 + 0.05 * (t / PHOTO_SEC)) }];
  } catch { return []; }
}

// scenes: [{type:'title',title} | {type:'photo',blob} | {type:'video',blob} | {type:'text',text}]
// audio: 버튼을 눌렀을 때 만든 AudioContext, song: 노래 파일(없으면 동영상 원래 소리)
export async function makeVideo({ canvas, scenes, song, audio, signal, onProgress }) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  await Promise.all([document.fonts?.load(`72px ${TITLE_FONT}`, '가'), document.fonts?.load(`40px ${TEXT_FONT}`, '가')]).catch(() => {});

  const dest = audio.createMediaStreamDestination();
  const volume = audio.createGain();
  let music = null;
  if (song) {
    let buffer;
    try { buffer = await audio.decodeAudioData(await song.arrayBuffer()); }
    catch { throw new Error('이 노래 파일은 읽을 수 없어요. mp3 나 m4a 파일을 골라 주세요.'); }
    music = audio.createBufferSource();
    music.buffer = buffer; music.loop = true;
    music.connect(volume).connect(dest);
  }
  await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 1500))]);
  // 소리 트랙에 아무것도 흐르지 않으면 녹화가 처음에 멈춰 버려요. 노래가 없어도 무음을 계속 흘려보내요.
  const silence = audio.createConstantSource();
  silence.offset.value = 0;
  silence.connect(dest);
  silence.start();

  // 녹화의 첫 화면이 검지 않게(사진첩 미리보기), 첫 장면을 먼저 그려 두고 시작해요
  const first = scenes[0] && scenes[0].type !== 'video' ? await stills(g, scenes[0]) : null;
  first?.[0]?.draw(0);

  const stream = canvas.captureStream(30);
  if (audio.state === 'running') dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  else if (song) throw new Error('소리를 켤 수 없어요. 다시 한번 눌러 주세요.');
  const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 5_000_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise((resolve, reject) => { recorder.onstop = resolve; recorder.onerror = (e) => reject(e.error || new Error('녹화하지 못했어요.')); });

  let skipped = 0;
  recorder.start(1000);
  let opened = false; // 첫 장면은 어둡게 시작하지 않아요 (사진첩 미리보기가 검게 보이지 않게)
  music?.start();
  try {
    for (let i = 0; i < scenes.length && !signal.aborted; i++) {
      const s = scenes[i];
      onProgress?.(i + 1, scenes.length);
      if (s.type === 'video') {
        if (!await playClip(g, s, audio, dest, !song, signal)) skipped++;
        continue;
      }
      const parts = i === 0 && first ? first : await stills(g, s);
      if (!parts.length) { skipped++; continue; }
      for (const p of parts) {
        const fadeIn = opened; opened = true;
        await run(p.sec, (t) => { p.draw(t); fade(g, t, p.sec, fadeIn); }, signal);
      }
    }
    if (!signal.aborted) { // 끝에는 노래를 서서히 줄여요
      volume.gain.setValueAtTime(1, audio.currentTime);
      volume.gain.linearRampToValueAtTime(0, audio.currentTime + 1.2);
      await run(1.3, () => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); }, signal);
    }
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    music?.stop();
    silence.stop();
    stream.getTracks().forEach((t) => t.stop());
  }
  if (signal.aborted) return null;
  await stopped;
  const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
  return { blob: await fixMp4(new Blob(chunks, { type })), type, ext: type === 'video/mp4' ? 'mp4' : 'webm', skipped };
}
