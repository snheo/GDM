// 장면 그리기. 모든 장면은 '장면이 시작하고 t초 뒤의 화면' 만 그려요. 그래서 어디서든 바로 재생할 수 있어요.
export const BEAT = 0.625; // 한 박의 길이(초). 노래가 1분에 96박이에요
export const W = 1280, H = 720, TAU = Math.PI * 2;
export const SERIF = '"Gowun Batang", serif', HAND = '"Nanum Pen Script", cursive', MONO = '"IBM Plex Mono", monospace';

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const prog = (t, from, dur) => clamp((t - from) / dur);
export const out = (k) => 1 - (1 - k) ** 3;
export const inOut = (k) => (k < 0.5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2);
export const back = (k) => 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
export const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
export const alpha = (g, a, fn) => { if (a <= 0) return; g.save(); g.globalAlpha *= clamp(a); fn(); g.restore(); };
export const at = (g, x, y, rot, scale, fn) => { g.save(); g.translate(x, y); g.rotate(rot); g.scale(scale, scale); fn(); g.restore(); };
export const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
export const shadow = (g, blur, y, a = 0.28) => { g.shadowColor = `rgba(30,15,30,${a})`; g.shadowBlur = blur; g.shadowOffsetY = y; };
export const noShadow = (g) => { g.shadowColor = 'transparent'; g.shadowBlur = 0; g.shadowOffsetY = 0; };

export function text(g, str, x, y, size, { font = SERIF, color = '#fff', align = 'center', bold = false, gap = 1.35, spacing = 0, max = 1180 } = {}) {
  if (str === undefined || str === null || str === '') return;
  g.save();
  g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color;
  g.letterSpacing = `${spacing}px`;
  const lines = String(str).split('\n'), set = (s) => { g.font = `${bold ? 700 : 400} ${s}px ${font}`; };
  set(size);
  if (max) { const w = Math.max(...lines.map((l) => g.measureText(l).width)); if (w > max) { size *= max / w; set(size); } }
  lines.forEach((l, i) => g.fillText(l, x, y + (i - (lines.length - 1) / 2) * size * gap));
  g.restore();
}

// 긴 글을 너비에 맞춰 여러 줄로 나눠요 (띄어쓰기에서, 긴 낱말은 글자에서)
export function wrapText(g, str, font, width) {
  g.save(); g.font = font;
  const lines = [];
  for (const para of String(str || '').split('\n')) {
    let line = '';
    for (const word of para.split(/(\s+)/)) {
      if (g.measureText(line + word).width <= width) { line += word; continue; }
      if (line.trim()) { lines.push(line.trimEnd()); line = ''; }
      for (const ch of word.trimStart()) { if (g.measureText(line + ch).width > width) { lines.push(line); line = ''; } line += ch; }
    }
    lines.push(line.trimEnd());
  }
  g.restore(); return lines;
}

export function vgrad(g, stops, y0 = 0, y1 = H) {
  const c = g.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([p, col]) => c.addColorStop(p, col));
  return c;
}
export const fill = (g, style, x = 0, y = 0, w = W, h = H) => { g.fillStyle = style; g.fillRect(x, y, w, h); };

export function heartPath(g, x, y, s) {
  g.beginPath(); g.moveTo(x, y + s * 0.62);
  g.bezierCurveTo(x - s * 1.15, y - s * 0.12, x - s * 0.62, y - s * 0.95, x, y - s * 0.36);
  g.bezierCurveTo(x + s * 0.62, y - s * 0.95, x + s * 1.15, y - s * 0.12, x, y + s * 0.62);
  g.closePath();
}
export const heart = (g, x, y, s, color) => { heartPath(g, x, y, s); g.fillStyle = color; g.fill(); };

// ───── 바탕 ─────
let grain;
export function paper(g, color) {
  fill(g, color);
  if (!grain) {
    grain = document.createElement('canvas'); grain.width = W; grain.height = H;
    const n = grain.getContext('2d');
    for (let i = 0; i < 5200; i++) {
      n.fillStyle = i % 2 ? 'rgba(255,255,255,.10)' : 'rgba(60,30,40,.05)';
      n.fillRect(rnd(i) * W, rnd(i + 9000) * H, 1 + rnd(i + 4) * 2, 1 + rnd(i + 5) * 2);
    }
  }
  g.drawImage(grain, 0, 0);
}
export function cloud(g, x, y, s, a) {
  alpha(g, a, () => { g.fillStyle = '#fff'; g.beginPath();
    for (const [dx, dy, r] of [[-60, 8, 34], [-20, -14, 46], [32, -6, 40], [72, 12, 28]]) { g.moveTo(x + (dx + r) * s, y + dy * s); g.arc(x + dx * s, y + dy * s, r * s, 0, TAU); }
    g.rect(x - 60 * s, y + 10 * s, 134 * s, 31 * s); g.fill(); });
}
export function starsBg(g, t, n = 90) {
  for (let i = 0; i < n; i++) alpha(g, 0.35 + 0.55 * Math.abs(Math.sin(t * (0.5 + rnd(i)) + i)), () => { g.fillStyle = '#fff'; g.beginPath(); g.arc(rnd(i + 40) * W, rnd(i + 80) * H, 0.8 + rnd(i + 7) * 1.8, 0, TAU); g.fill(); });
}
export function snowfall(g, t, n = 70) {
  g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath();
  for (let i = 0; i < n; i++) {
    const r = 1.5 + rnd(i) * 4.5, x = (rnd(i + 3) * W + Math.sin(t * 0.8 + i) * 26 + W) % W, y = (rnd(i + 6) * H + t * (45 + r * 22)) % (H + 20) - 10;
    g.moveTo(x + r, y); g.arc(x, y, r, 0, TAU);
  }
  g.fill();
}
export function auroraLight(g, t, a = 1) {
  g.save(); g.globalCompositeOperation = 'screen';
  [['90,255,180', 0.24, 0], ['120,120,255', 0.32, 2], ['190,90,240', 0.18, 4]].forEach(([c, h, k]) => {
    for (let i = 0; i < W / 30 + 1; i++) {
      const x = i * 30 - 20, sway = Math.sin(i * 0.33 + t * 0.7 + k) * 70, top = H * 0.05 + sway + Math.sin(i * 0.12 + k) * 60, len = H * h * (1.1 + 0.5 * Math.sin(i * 0.5 + t * 0.9 + k));
      const col = g.createLinearGradient(0, top, 0, top + len);
      col.addColorStop(0, `rgba(${c},0)`); col.addColorStop(0.7, `rgba(${c},${0.30 * a})`); col.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = col; g.fillRect(x, top, 34, len);
    }
  });
  g.restore();
}
export function tape(g, x, y, rot, color) {
  at(g, x, y, rot, 1, () => { g.globalAlpha *= 0.75; g.fillStyle = color; g.fillRect(-58, -17, 116, 34); g.fillStyle = 'rgba(255,255,255,.35)'; for (let i = -50; i < 58; i += 18) g.fillRect(i, -17, 7, 34); });
}

// ───── 사진 ─────
// slot.src 에 그림이나 동영상이 들어 있어요. 칸에 꽉 차게 자르고, 위쪽(얼굴)을 조금 더 남겨요.
export function photo(g, slot, x, y, w, h, zoom = 1, r = 0) {
  g.save();
  if (r) { rr(g, x, y, w, h, r); } else { g.beginPath(); g.rect(x, y, w, h); }
  g.clip();
  const s = slot?.src, sw = s?.videoWidth || s?.width, sh = s?.videoHeight || s?.height;
  if (sw && sh) {
    const k = Math.max(w / sw, h / sh) * zoom, fy = slot.fy ?? 0.42;
    g.drawImage(s, x + (w - sw * k) * 0.5, y + (h - sh * k) * fy, sw * k, sh * k);
  } else fill(g, '#b9aeb8', x, y, w, h);
  if (slot?.temp && w > 120) {
    const fs = clamp(w * 0.052, 17, 30);
    g.font = `500 ${fs}px "Noto Sans KR", sans-serif`;
    const label = slot.label, tw = Math.min(g.measureText(label).width + fs * 1.3, w - 8);
    rr(g, x + w / 2 - tw / 2, y + h * 0.5 - fs, tw, fs * 2, fs); g.fillStyle = 'rgba(30,20,35,.62)'; g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, x + w / 2, y + h * 0.5 + 1, tw - fs);
  }
  g.restore();
}

export function polaroid(g, slot, x, y, w, rot, k, tapeColor, ratio = 1.12) {
  if (k <= 0) return;
  const m = w * 0.055, ph = (w - m * 2) * ratio, h = ph + m * 1.2 + w * 0.17;
  alpha(g, k * 3, () => at(g, x, y - (1 - out(k)) * 60, rot + (1 - out(k)) * 0.12, lerp(1.35, 1, back(k)), () => {
    shadow(g, 34, 16); g.fillStyle = '#fffdf8'; g.fillRect(-w / 2, -h / 2, w, h); noShadow(g);
    photo(g, slot, -w / 2 + m, -h / 2 + m, w - m * 2, ph);
    if (tapeColor) tape(g, 0, -h / 2, -0.05, tapeColor);
  }));
}
export const shade = (g, a = 0.62) => fill(g, vgrad(g, [[0, 'rgba(15,8,20,0)'], [1, `rgba(15,8,20,${a})`]], H * 0.6, H), 0, H * 0.6, W, H * 0.4);
