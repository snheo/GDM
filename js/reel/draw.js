// 장면 그리기. '장면이 시작하고 t초 뒤의 화면' 만 그려서 어디서든 바로 재생할 수 있어요.
import { TAU, clamp, lerp, rnd, at, alpha, ell, box, BG, stage } from './stage.js';

export const W = 1280, H = 720;
const BAR = 76;
const TITLEF = '"Nanum Myeongjo", serif', SUBF = '"Noto Sans KR", sans-serif', MONO = '"IBM Plex Mono", monospace';
const prog = (t, a, d) => clamp((t - a) / d), out = (k) => 1 - (1 - k) ** 3, ease = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const view = { labels: true }; // 임시 그림 위에 무엇을 찍을지 적어 줘요

function text(g, str, x, y, size, { font = TITLEF, color = '#fff8ec', align = 'center', bold = 800, gap = 1.4, spacing = 0, max = 0 } = {}) {
  g.save(); g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.letterSpacing = `${spacing}px`;
  const lines = String(str).split('\n'), set = () => { g.font = `${bold} ${size}px ${font}`; }; set();
  if (max) { const w = Math.max(...lines.map((l) => g.measureText(l).width)); if (w > max) { size *= max / w; set(); } }
  lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * gap)); g.restore();
}
const fill = (g, c, x = 0, y = 0, w = W, h = H) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const grad = (g, x0, y0, x1, y1, ...s) => { const q = g.createLinearGradient(x0, y0, x1, y1); s.forEach((c, i) => q.addColorStop(i / (s.length - 1), c)); return q; };

// 사진·영상 한 칸. 세로로 찍은 영상은 자르지 않고 뒤를 흐리게 채워요. 말하지 않을 때는 on=false
const tiny = document.createElement('canvas'); tiny.width = 48; tiny.height = 27;
function shot(g, slot, x, y, w, h, t, { zoom = 1, on = true } = {}) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  const s = slot.src, sw = s?.videoWidth || s?.width, sh = s?.videoHeight || s?.height;
  if (s?.videoWidth) slot.want = { time: slot.from + t, at: performance.now(), on };
  if (sw && sh) {
    const portrait = sw / sh < 1 && w / h > 1;
    if (portrait) { const q = tiny.getContext('2d'), k = Math.max(48 / sw, 27 / sh); q.drawImage(s, (48 - sw * k) / 2, (27 - sh * k) / 2, sw * k, sh * k); g.drawImage(tiny, x, y, w, h); fill(g, 'rgba(0,0,0,.4)', x, y, w, h); }
    const k = (portrait ? Math.min : Math.max)(w / sw, h / sh) * zoom;
    g.drawImage(s, x + (w - sw * k) / 2, y + (h - sh * k) * 0.45, sw * k, sh * k);
  } else if (!slot.temp) fill(g, '#1d141c', x, y, w, h); else {
    const k = Math.max(w / W, h / H) * zoom;
    g.translate(x + w / 2, y + h / 2); g.scale(k, k); g.translate(-W / 2, -H / 2); stage(g, slot, slot.p ? 1.2 : t); if (slot.p) { fill(g, 'rgba(120,80,40,.30)'); g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.75; fill(g, '#8a7a66'); }
  }
  g.restore();
  if (!s && slot.temp && view.labels) { const full = h > 600, X = x + (full ? 28 : 12), Y = y + (full ? BAR + 18 : 12), str = `${slot.p ? '사진' : slot.mic ? '영상, 소리 살림' : '영상'}: ${slot.p || slot.v}`; g.save(); g.font = `500 20px ${SUBF}`; box(g, X, Y, g.measureText(str).width + 26, 36, 'rgba(20,12,16,.66)', 18); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(str, X + 13, Y + 19); g.restore(); }
}
const full = (g, slot, t, o) => shot(g, slot, 0, 0, W, H, t, o);
function subtitle(g, str, a = 1) { alpha(g, a, () => { g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 10; g.shadowOffsetY = 2; text(g, str, W / 2, 598, 34, { font: SUBF, bold: 500, max: 1080 }); }); }
const lineAt = (lines, t) => lines.filter(([a]) => t >= a).at(-1);
function cut(shots, t) { let a = 0, i = 0; while (i < shots.length - 1 && t >= a + shots[i].sec) a += shots[i++].sec; return [shots[i], t - a, shots[i].sec, i]; } // 자리마다 길이(sec)가 달라요

let temps; // 사진 미션이 비어 있을 때 쓰는 작은 임시 사진들
function tempPics() {
  if (temps) return temps; const bg = ['city', 'park', 'snow', 'aurora', 'beach', 'castle', 'pier', 'cafe', 'steps', 'rink'], act = ['hands', 'lean', 'jump', 'cheers', 'back'];
  return temps = Array.from({ length: 35 }, (_, i) => { const c = document.createElement('canvas'); c.width = 192; c.height = 180; const q = c.getContext('2d'); q.scale(0.25, 0.25); q.translate(-256, 0); stage(q, { bg: bg[i % 10], act: act[(i * 3) % 5] }, i * 0.7); return c; });
}

export const DRAW = {
  leader(g, t) {
    const n = 3 - Math.floor(t), k = t % 1, j = Math.floor(t * 12);
    fill(g, '#cfc2a8'); g.save(); g.translate((rnd(j) - 0.5) * 5, (rnd(j + 3) - 0.5) * 5);
    g.fillStyle = 'rgba(60,45,35,.34)'; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 900, -Math.PI / 2, -Math.PI / 2 + k * TAU); g.fill();
    g.strokeStyle = '#3a2c26'; g.lineWidth = 4; g.beginPath(); g.moveTo(-20, H / 2); g.lineTo(W + 20, H / 2); g.moveTo(W / 2, -20); g.lineTo(W / 2, H + 20); g.stroke();
    for (const r of [210, 236]) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, TAU); g.stroke(); }
    text(g, Math.max(1, n), W / 2, H / 2 + 14, 300, { font: MONO, bold: 700, color: '#2b1f1b' }); g.restore();
    for (let i = 0; i < 5; i++) if (rnd(j * 7 + i) > 0.5) fill(g, 'rgba(255,250,235,.6)', rnd(j + i * 9) * W, 0, 2, H);
  },
  studio(g, t, s) {
    full(g, s.shots[0], t); fill(g, 'rgba(30,20,50,.34)');
    alpha(g, Math.min(prog(t, 0.5, 0.8), 1 - prog(t, 3.4, 0.5)), () => { at(g, W / 2, 330, 0, 1 + t * 0.012, () => {
      const c = '#fff8ec'; for (const k of [-1, 1]) ell(g, -50 + k * 17, -118, 11, 36, c, k * 0.14); ell(g, -50, -56, 46, 41, c); for (const k of [-1, 1]) ell(g, 48 + k * 32, -88, 15, 15, c); ell(g, 48, -56, 47, 41, c);
      text(g, s.title, 0, 50, 62, { spacing: 10 }); text(g, s.text, 0, 116, 26, { bold: 700, spacing: 8 }); }); });
  },
  title(g, t, s) {
    full(g, s.shots[0], t); fill(g, grad(g, 0, 0, 0, H, 'rgba(35,15,30,.75)', 'rgba(35,15,30,.2)', 'rgba(35,15,30,.55)'));
    const lines = s.title.split('\n'); let n = 0; // 한 글자씩 떠올라요
    g.save(); g.shadowColor = 'rgba(30,10,20,.6)'; g.shadowBlur = 24; g.font = `800 82px ${TITLEF}`; g.textBaseline = 'middle'; g.letterSpacing = '8px'; g.fillStyle = '#fff8ec';
    lines.forEach((l, i) => { let x = W / 2 - (g.measureText(l).width - 8) / 2; for (const ch of l) { const k = prog(t, 1.2 + n * 0.14, 0.9); alpha(g, k, () => g.fillText(ch, x, 215 + i * 112 + (1 - out(k)) * 16)); x += g.measureText(ch).width; n++; } }); g.restore();
    alpha(g, prog(t, 4.3, 0.9), () => text(g, s.text, W / 2, 604, 25, { bold: 700, spacing: 2 }));
  },
  act(g, t, s, d) {
    full(g, s.shots[0], t, { zoom: 1 + 0.04 * t / d }); fill(g, grad(g, 0, 0, W * 0.62, 0, 'rgba(20,10,16,.72)', 'rgba(20,10,16,0)'));
    const a = prog(t, 0.5, 0.6); alpha(g, a, () => { const x = lerp(70, 92, out(a)); text(g, s.part, x, 350, 34, { align: 'left', bold: 700 }); text(g, s.title, x, 428, 92, { align: 'left', spacing: 4 }); });
    alpha(g, prog(t, 1.2, 0.6), () => { fill(g, '#fff8ec', 94, 500, 44 * out(prog(t, 1.2, 0.7)), 3); text(g, s.text, 154, 502, 28, { align: 'left', bold: 700 }); });
  },
  thennow(g, t, s, d) {
    fill(g, '#2b1d1a'); const [then, now] = s.shots, k = ease(prog(t, 1.4, 0.65)), w = lerp(640, 560, k), h = w * 0.75, x = lerp(W / 2, 338, k), y = H / 2 - 12 + k * 4;
    alpha(g, prog(t, 1.7, 0.4), () => { shot(g, now, 662, 146, 560, 420, Math.max(0, t - 1.7)); });
    at(g, x, y, lerp(-0.035, 0, k), 1, () => { g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 34; const b = lerp(18, 0, k); fill(g, '#fbf4e6', -w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2); g.shadowBlur = 0; g.shadowColor = 'transparent'; shot(g, then, -w / 2, -h / 2, w, h, 0); });
    alpha(g, prog(t, 0.3, 0.4) * lerp(1, 1, k), () => { if (k > 0.6) alpha(g, (k - 0.6) / 0.4, () => text(g, '그때', 338, 604, 32)); });
    alpha(g, prog(t, 2.1, 0.4), () => text(g, '지금', 942, 604, 32));
  },
  line(g, t, s, d) {
    full(g, s.shots[0], t, { zoom: 1 + 0.03 * t / d }); fill(g, grad(g, 0, 440, 0, 660, 'rgba(10,5,10,0)', 'rgba(10,5,10,.6)'), 0, 440, W, 280);
    const l = lineAt(s.lines, t); if (l?.[1]) subtitle(g, l[1], prog(t, l[0], 0.2));
  },
  montage(g, t, s, d) { const [q, lt, one] = cut(s.shots, t); full(g, q, lt, { zoom: 1.06 - 0.05 * lt / one }); },
  voice(g, t, s, d) { // 얼굴 → 여행 영상(목소리는 계속) → 얼굴
    const a = 2.6, b = d - 1.5, q = s.shots[0];
    if (t < a || t >= b || !s.again.length) full(g, q, t);
    else { const n = s.again.length, one = (b - a) / n, i = Math.min(n - 1, Math.floor((t - a) / one)), lt = t - a - i * one; full(g, s.again[i], lt, { zoom: 1.07 - 0.05 * lt / one }); if (q.src) q.want = { time: q.from + t, at: performance.now(), on: true }; }
    fill(g, grad(g, 0, 440, 0, 660, 'rgba(10,5,10,0)', 'rgba(10,5,10,.6)'), 0, 440, W, 280); const l = lineAt(s.lines, t); if (l?.[1]) subtitle(g, l[1], prog(t, l[0], 0.2));
  },
  wide(g, t, s, d) { full(g, s.shots[0], t, { zoom: 1.06 - 0.06 * t / d }); },
  pair(g, t, s, d) {
    fill(g, '#160d12'); const [a, b] = s.shots, half = 2 + a.sec, right = t >= half, k = ease(prog(t, half - 0.3, 0.6)), xs = lerp(860, 420, k), open = out(prog(t, 1.6, 0.6));
    alpha(g, open, () => { shot(g, a, 0, 0, xs - 4, H, clamp(t - 2, 0, half - 2), { on: !right }); alpha(g, k * 0.5, () => fill(g, '#000', 0, 0, xs - 4, H)); shot(g, b, xs + 4, 0, W - xs - 4, H, Math.max(0, t - half), { on: right }); alpha(g, (1 - k) * 0.5, () => fill(g, '#000', xs + 4, 0, W, H)); fill(g, '#fff8ec', xs - 4, 0, 8, H); });
    alpha(g, Math.min(prog(t, 0.2, 0.4), 1 - prog(t, 1.5, 0.4)), () => text(g, s.title, W / 2, H / 2, 54, { max: 1100 }));
    if (t > 2.2) { fill(g, grad(g, 0, 480, 0, 660, 'rgba(10,5,10,0)', 'rgba(10,5,10,.6)'), 0, 480, W, 240); if (s.lines[right ? 1 : 0]) subtitle(g, s.lines[right ? 1 : 0]); }
  },
  cameo(g, t, s, d) {
    const [q, lt, one, i] = cut(s.shots, t); full(g, q, lt);
    if (!i) alpha(g, 1 - prog(t, 1.1, 0.4), () => { fill(g, '#241626'); text(g, s.title, W / 2, H / 2, 78, { spacing: 14 }); });
    const k = out(prog(lt, i ? 0.4 : 1.5, 0.5)); alpha(g, k, () => { fill(g, '#fbf3e6', lerp(40, 80, k), 540, 8, 62); g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 12; text(g, s.names[i], lerp(68, 108, k), 552, 36, { align: 'left' }); text(g, s.title, lerp(68, 108, k), 592, 20, { font: SUBF, bold: 500, align: 'left' }); });
    alpha(g, i ? 1 - prog(lt, 0, 0.18) : 0, () => fill(g, '#fff'));
  },
  envelope(g, t, s) {
    fill(g, '#4c101f'); const q = g.createRadialGradient(640, 340, 40, 640, 340, 620); q.addColorStop(0, 'rgba(255,214,150,.5)'); q.addColorStop(1, 'rgba(20,0,8,.65)'); fill(g, q);
    const open = ease(prog(t, 0.6, 0.6)), up = out(prog(t, 1.2, 0.8)), big = ease(prog(t, 1.9, 0.6));
    at(g, 640, 440, 0, 1, () => {
      const flap = (k) => { g.fillStyle = k < 0 ? '#e9d3a8' : '#dcc08a'; g.beginPath(); g.moveTo(-230, -120); g.lineTo(230, -120); g.lineTo(0, -120 + 150 * k); g.fill(); };
      box(g, -230, -120, 460, 270, '#c9a86e', 6); if (open > 0.5) flap(1 - open * 2);
      at(g, 0, lerp(20, -150, up), 0, 1 + big * 0.42, () => { g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 20; box(g, -205, -100, 410, 200, '#fffaf0', 4); g.shadowBlur = 0; g.shadowColor = 'transparent'; g.strokeStyle = '#c69a48'; g.lineWidth = 3; g.strokeRect(-192, -87, 384, 174); text(g, s.title, 0, -36, 34, { color: '#8a5a24' }); alpha(g, prog(t, 2.2, 0.4), () => text(g, s.text, 0, 30, 58, { color: '#3a1d24', max: 350 })); });
      if (big < 1) alpha(g, 1 - big, () => { g.fillStyle = '#ecd8b0'; g.beginPath(); g.moveTo(-230, -120); g.lineTo(0, 40); g.lineTo(230, -120); g.lineTo(230, 150); g.lineTo(-230, 150); g.fill(); if (open <= 0.5) flap(1 - open * 2); });
    });
    if (t > 2) for (let i = 0; i < 60; i++) { const k = (t - 2) * (0.5 + rnd(i)) * 0.9; at(g, 640 + (rnd(i + 5) - 0.5) * 1300 * Math.min(1, k * 2), 300 - 330 * k + 620 * k * k + rnd(i + 9) * 60, t * 5 + i, 1, () => fill(g, ['#f3cc62', '#fff3d0', '#e5788a'][i % 3], -5, -8, 10, 16)); }
  },
  award(g, t, s, d) {
    full(g, s.shots[0], t, { zoom: 1 + 0.05 * t / d }); fill(g, grad(g, 0, 400, 0, 660, 'rgba(20,8,10,0)', 'rgba(20,8,10,.75)'), 0, 400, W, 320);
    alpha(g, prog(t, 2.6, 0.6), () => { text(g, s.title, W / 2, 544, 54, { color: '#ffdf97', spacing: 4 }); text(g, s.text, W / 2, 604, 26, { font: SUBF, bold: 500 }); });
  },
  credits(g, t, s, d) {
    fill(g, '#120c10'); const [funny, many] = s.shots, tiles = many.pics?.length ? 35 : many.temp ? 35 : 0, X = 56, Y = 128, cw = 96, ch = 90; // 웃긴 장면 위로 사진 미션이 한 장씩 덮여요
    shot(g, funny, X, Y, cw * 7, ch * 5, t); const pics = many.pics?.length ? many.pics : tiles ? tempPics() : [];
    for (let i = 0; i < tiles; i++) { const k = prog(t, 3.6 + i * 0.11, 0.25); if (!k) break; const c = (i * 16) % 35, x = X + (c % 7) * cw, y = Y + Math.floor(c / 7) * ch, p = pics[i % pics.length], r = Math.max((cw - 4) / p.width, (ch - 4) / p.height); alpha(g, k, () => at(g, x + cw / 2, y + ch / 2, 0, lerp(1.5, 1, out(k)), () => { fill(g, '#fbf4e6', -cw / 2, -ch / 2, cw, ch); g.beginPath(); g.rect(-cw / 2 + 2, -ch / 2 + 2, cw - 4, ch - 4); g.clip(); g.drawImage(p, -p.width * r / 2, -p.height * r / 2, p.width * r, p.height * r); })); }
    g.save(); g.beginPath(); g.rect(750, BAR, 520, H - BAR * 2); g.clip();
    let y = 640 - t / d * 960; for (const [a, b] of s.roll) { const n = b.split('\n').length; text(g, a, 900, y, 22, { align: 'right', bold: 700, color: '#c9b3a4' }); text(g, b, 930, y + (n - 1) * 20, 30, { align: 'left', bold: 700 }); y += 70 + n * 40; } g.restore();
  },
  word(g, t, s, d) {
    BG.aurora(g, t); fill(g, 'rgba(8,8,24,.5)'); alpha(g, prog(t, 0.2, 0.5), () => text(g, s.title, W / 2, 262, 32, { bold: 700, spacing: 2 }));
    const k = prog(t, 1.1, 0.7); alpha(g, k, () => at(g, W / 2, 376, 0, lerp(1.25, 1, out(k)), () => text(g, s.text, 0, 0, 110, { spacing: 8, max: 1000 })));
  },
  invite(g, t, s, d) { DRAW.envelope(g, t, s); alpha(g, prog(t, 3, 0.6), () => text(g, s.sub, W / 2, 619, 28, { bold: 700, color: '#ffe3b0' })); },
};

// 마무리: 색감, 필름 알갱이, 위아래 검은 띠
const GRADE = { warm: ['#ffd9ae', 0.22], cold: ['#a9c6ff', 0.24], gold: ['#ffcf8a', 0.22], plain: ['#fff0e0', 0.1] };
const grains = [0, 1, 2, 3].map((k) => { const c = document.createElement('canvas'); c.width = c.height = 256; const q = c.getContext('2d'), im = q.createImageData(256, 256); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 15; } q.putImageData(im, 0, 0); return c; });
let vig;
export function finish(g, T, s, t, d) {
  const [c, a] = GRADE[s.act.grade]; if (s.shots.length) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = a * 1.5; fill(g, c); g.restore(); }
  if (!vig) { vig = g.createRadialGradient(W / 2, H / 2, 330, W / 2, H / 2, 800); vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(0,0,0,.45)'); } fill(g, vig);
  const j = Math.floor(T * 14); g.fillStyle = g.createPattern(grains[j % 4], 'repeat'); g.save(); g.translate(-(j * 37 % 256), -(j * 61 % 256)); g.fillRect(0, 0, W + 256, H + 256); g.restore();
  const dark = Math.max(s.first && s.idx ? 1 - prog(t, 0, 0.45) : 0, s.last ? prog(t, d - 0.35, 0.35) : 0); if (dark) alpha(g, dark, () => fill(g, '#000'));
  fill(g, '#000', 0, 0, W, BAR); fill(g, '#000', 0, H - BAR, W, BAR);
}
