// 템플릿 25가지. DRAW.이름(g, t, s, c, d, n): t초 뒤 화면, s 장면(글과 사진 자리), c 구간 색, d 장면 길이
import { BEAT, W, clamp, lerp, prog, out, inOut, back, rnd, alpha, at, rr, shadow, noShadow, text, wrapText, vgrad, fill, heartPath, heart, paper, cloud, starsBg, snowfall, auroraLight, photo, polaroid, shade, H, TAU, HAND, MONO } from './base.js';
import { geo, landPaths, routePoint, MAPS, plane, car, lakePaths } from './worldmap.js';

const CX = W / 2, CY = H / 2;
const DARK = (c) => !!c.dark; // 밤 구간은 종이색을 밝게 써요

// 세로 사진이 가로 화면에 들어갈 때는 잘라 내지 않고, 뒤를 흐린 사진으로 채워요
const tiny = document.createElement('canvas'); tiny.width = 32; tiny.height = 18;
const size = (slot) => { const s = slot?.src; return [s?.videoWidth || s?.width || 0, s?.videoHeight || s?.height || 0]; };
const tall = (slot) => { const [w, h] = size(slot); return w > 0 && w / h < 1; };
function blurred(g, slot, x, y, w, h) {
  const [sw, sh] = size(slot), k = Math.max(32 / sw, 18 / sh), q = tiny.getContext('2d');
  q.drawImage(slot.src, (32 - sw * k) / 2, (18 - sh * k) / 2, sw * k, sh * k);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.imageSmoothingQuality = 'high';
  g.drawImage(tiny, x - w * 0.05, y - h * 0.05, w * 1.1, h * 1.1); fill(g, 'rgba(20,10,25,.42)', x, y, w, h); g.restore();
}
function smart(g, slot, x, y, w, h, zoom = 1, cx = 0.5) {
  if (!tall(slot)) return photo(g, slot, x, y, w, h, zoom);
  const [sw, sh] = size(slot), pw = Math.min(w, h * Math.max(sw / sh, 0.62));
  blurred(g, slot, x, y, w, h);
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); shadow(g, 40, 0, 0.5); fill(g, '#222', x + w * cx - pw / 2, y, pw, h); noShadow(g); photo(g, slot, x + w * cx - pw / 2, y, pw, h, zoom); g.restore();
}
// 화면 가득 한 장 + 글. 세로 사진이면 사진은 오른쪽, 글은 왼쪽에 놓아요
function hero(g, slot, zoom) {
  if (tall(slot)) { smart(g, slot, 0, 0, W, H, zoom, 0.7); return [360, 340]; }
  photo(g, slot, 0, 0, W, H, zoom); shade(g); return [CX, 600];
}
function heroText(g, s, t, [x, y]) {
  alpha(g, prog(t, 0.3, 0.6), () => { shadow(g, 16, 2, 0.6); text(g, s.title, x, y - (s.text ? 24 : 0), 66, { bold: true, max: x < CX ? 560 : 1000 }); if (s.text) text(g, s.text, x, y + 54, 50, { font: HAND, max: 560 }); });
}

// 글 칸이 비어 있으면 안 나오는 화면 아래 글
function bottomText(g, str, t) {
  if (!str) return;
  alpha(g, prog(t, 0.3, 0.5), () => { shade(g, 0.7); shadow(g, 14, 2, 0.6); text(g, str, CX, 640, 60, { bold: true, max: 1100 }); });
}

export const DRAW = {
  opening(g, t, s, c) {
    fill(g, vgrad(g, [[0, '#8d86c9'], [0.45, '#e6aebf'], [0.8, '#ffd9bf'], [1, '#fff0dc']]));
    if (s.p[0]?.src) { smart(g, s.p[0], 0, 0, W, H, 1.02 + t * 0.012); fill(g, vgrad(g, [[0, 'rgba(110,95,170,.5)'], [0.6, 'rgba(190,120,150,.35)'], [1, 'rgba(255,215,190,.45)']])); }
    cloud(g, 170 + t * 14, 130, 1.1, 0.5); cloud(g, 1120 - t * 10, 560, 1.5, 0.75); cloud(g, 150 + t * 9, 620, 1.9, 0.9); cloud(g, 1050 + t * 7, 90, 0.8, 0.45); cloud(g, 700 - t * 6, 690, 1.7, 0.8);
    const pt = (k) => { const a = -Math.PI + k * TAU, x = 16 * Math.sin(a) ** 3, y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a); return [CX + x * 25, 318 - y * 18.5]; };
    const k = inOut(prog(t, -0.35, 3.3));
    g.save(); g.setLineDash([3, 17]); g.lineCap = 'round'; g.lineWidth = 7; g.strokeStyle = '#fff'; g.beginPath();
    for (let i = 0; i <= 160 * k; i++) g.lineTo(...pt(i / 160)); g.stroke(); g.restore();
    const [x, y] = pt(k), [x2, y2] = pt(Math.min(1, k + 0.01)), [x3, y3] = pt(k - 0.01);
    if (k < 0.995) plane(g, x, y, Math.atan2(y2 - y3, x2 - x3), 1.4, '#fff'); else heart(g, x, y - 10, 26 + 4 * Math.sin(t * 5), c.accent);
    alpha(g, prog(t, 1.0, 0.8), () => text(g, s.title, CX, 292, 118, { bold: true, spacing: 8 }));
    alpha(g, prog(t, 1.9, 0.8), () => text(g, s.text, CX, 402, 36, { font: MONO }));
    alpha(g, prog(t, 2.4, 0.8), () => text(g, s.brand, CX, 660, 30, { bold: true, color: c.ink, spacing: 5 })); // 만든 곳 이름은 데이터에 있어요
  },

  boarding(g, t, s, c) {
    paper(g, c.bg); cloud(g, 130 + t * 12, 90, 1, 0.8); cloud(g, 1160 - t * 12, 650, 1.3, 0.8);
    const k = back(prog(t, 0, 0.6));
    at(g, lerp(2000, CX, k), CY, -0.02, 1, () => {
      shadow(g, 40, 20); g.fillStyle = '#fffdf8'; rr(g, -560, -270, 1120, 540, 26); g.fill(); noShadow(g);
      g.fillStyle = c.accent; g.beginPath(); g.roundRect(-560, -270, 1120, 84, [26, 26, 0, 0]); g.fill();
      text(g, 'BOARDING PASS', -526, -226, 32, { font: MONO, align: 'left', bold: true }); heart(g, 512, -228, 21, '#fff');
      photo(g, s.p[0], -530, -160, 400, 400, 1 + t * 0.02, 10);
      text(g, s.code0, -92, -76, 74, { font: MONO, color: c.ink, align: 'left', bold: true, max: 142 }); text(g, s.code1, 292, -76, 74, { font: MONO, color: c.ink, align: 'right', bold: true, max: 142 });
      text(g, s.title, -88, 2, 48, { font: HAND, color: c.ink, align: 'left', max: 180 }); text(g, s.to, 288, 2, 48, { font: HAND, color: c.ink, align: 'right', max: 180 });
      g.save(); g.setLineDash([4, 12]); g.strokeStyle = c.accent; g.lineWidth = 4; g.beginPath(); g.moveTo(56, -76); g.lineTo(146, -76); g.stroke(); g.restore();
      plane(g, lerp(62, 138, inOut(prog(t, 0.6, 1.8))), -76, 0, 0.7, c.accent);
      [['DATE', s.date], ['PASSENGER', s.who], ['SEAT', s.seat]].forEach(([a, b], i) => { const x = [-90, 72, 212][i]; text(g, a, x, 92, 18, { font: MONO, color: '#a5949c', align: 'left' }); text(g, b, x, 134, i ? 46 : 28, { font: i ? HAND : MONO, color: c.ink, align: 'left', max: [146, 126, 104][i] }); });
      g.save(); g.setLineDash([10, 12]); g.strokeStyle = '#d9cdc8'; g.lineWidth = 3; g.beginPath(); g.moveTo(330, -170); g.lineTo(330, 250); g.stroke(); g.restore();
      g.fillStyle = c.bg; for (const y of [-270, 270]) { g.beginPath(); g.arc(330, y, 22, 0, TAU); g.fill(); }
      g.fillStyle = c.ink; for (let i = 0, y = -150; y < 236; i++) { const h = 2 + Math.floor(rnd(i + 2) * 4) * 2; g.fillRect(372, y, 92, Math.min(h, 238 - y)); y += h + 3 + rnd(i + 60) * 6; }
      at(g, 512, 44, Math.PI / 2, 1, () => text(g, `${s.code0 || ''} TO ${s.code1 || ''}`, 0, 0, 24, { font: MONO, color: c.ink, max: 360 }));
      const st = prog(t, BEAT * 3, 0.22);
      if (st && s.stamp) alpha(g, st, () => at(g, -318, 180, -0.16, lerp(2.2, 1, st), () => { g.strokeStyle = c.accent; g.lineWidth = 7; rr(g, -150, -46, 300, 92, 12); g.fillStyle = 'rgba(255,253,248,.9)'; g.fill(); g.stroke(); text(g, s.stamp, 0, 3, 36, { font: MONO, color: c.accent, bold: true, max: 270 }); }));
    });
  },

  window(g, t, s, c) {
    const night = DARK(c);
    fill(g, vgrad(g, night ? [[0, '#3c4a68'], [1, '#25304b']] : [[0, '#f3eef0'], [1, '#d8ccd4']]));
    s.p.forEach((p, i) => { // 나란히 앉은 두 창문이 차례로 열려요
      const w = 340, h = 460, x = (i ? 900 : 380) - w / 2, y = 70, r = 160;
      g.save(); shadow(g, 44, 18, 0.35); g.fillStyle = night ? '#53617f' : '#fffaf7'; rr(g, x - 42, y - 42, w + 84, h + 84, r + 36); g.fill(); noShadow(g);
      g.strokeStyle = night ? '#6d7c9c' : '#e3d7dc'; g.lineWidth = 7; rr(g, x - 16, y - 16, w + 32, h + 32, r + 13); g.stroke();
      rr(g, x, y, w, h, r); g.clip(); photo(g, p, x, y, w, h, 1.04 + t * 0.02);
      cloud(g, x - 60 + t * 70, y + h - 40, 1.1, 0.7);
      const up = lerp(0, -h - 20, inOut(prog(t, 0.1 + i * BEAT * 2, 0.8)));
      fill(g, night ? '#7d8aa8' : '#efe6e8', x, y + up, w, h); fill(g, night ? '#5f6d8d' : '#d9cbd1', x + w / 2 - 55, y + up + h - 46, 110, 14); g.restore();
    });
    alpha(g, prog(t, 0.6, 0.6), () => text(g, s.text, CX, 645, 76, { font: HAND, color: night ? '#edf4ff' : c.ink }));
  },

  map(g, t, s, c, d) {
    const m = MAPS[s.map] || MAPS.day, all = s.film.places, a = all.find((p) => p.id === s.a), b = all.find((p) => p.id === s.b);
    const A = geo(a.lon, a.lat), B = geo(b.lon, b.lat), dx = Math.abs(B[0] - A[0]), dy = Math.abs(B[1] - A[1]), short = Math.hypot(dx, dy) < 30;
    const fly = inOut(prog(t, 0.15, d * 0.5)), [px, py] = routePoint(a, b, fly);
    const far = short ? 330 / Math.hypot(dx, dy) : clamp(Math.min(900 / dx, 460 / dy), 0.95, 4), near = short ? far : Math.max(far, 1.7), zoom = lerp(far, near, inOut(prog(t, d * 0.3, d * 0.3)));
    const look = short ? [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2] : [lerp(px, B[0], fly), lerp(py, B[1], fly)], arrive = inOut(prog(t, d * 0.4, 0.7)), ox = CX - 240 * arrive, oy = CY - 70 * arrive;
    fill(g, m.sea);
    g.save(); g.translate(ox, oy); g.scale(zoom, zoom); g.translate(-look[0], -look[1]);
    g.fillStyle = m.land; g.strokeStyle = m.line; g.lineWidth = 3 / zoom; g.lineJoin = 'round';
    landPaths.forEach((p) => { g.fill(p); g.stroke(p); }); g.fillStyle = m.sea; lakePaths.forEach((p) => { g.fill(p); g.stroke(p); });
    if (short) alpha(g, 0.4, () => { g.save(); g.clip(landPaths[0]); g.lineWidth = 2 / zoom; g.strokeStyle = m.line; g.beginPath(); // 도시 안에서는 길을 그려요
      for (let i = -14; i < 15; i++) { const v = i * 1.6; g.moveTo(look[0] + v - 3, look[1] - 20); g.lineTo(look[0] + v + 3, look[1] + 20); g.moveTo(look[0] - 24, look[1] + v + 3); g.lineTo(look[0] + 24, look[1] + v - 3); } g.stroke(); g.restore(); });
    // 지나온 길 전체는 옅게, 지금 가는 길은 진하게
    const line = (p, q, k, w, col) => { g.beginPath(); for (let i = 0; i <= 60 * k; i++) g.lineTo(...routePoint(p, q, i / 60)); g.strokeStyle = col; g.lineWidth = w / zoom; g.setLineDash([2 / zoom, 15 / zoom]); g.lineCap = 'round'; g.stroke(); };
    for (let i = 1; i < all.length && all[i] !== b; i++) alpha(g, 0.5, () => line(all[i - 1], all[i], 1, 6, c.accent));
    line(a, b, fly, 9, c.accent); g.setLineDash([]);
    g.restore();
    const scr = ([x, y]) => [ox + (x - look[0]) * zoom, oy + (y - look[1]) * zoom];
    for (const [n, P] of [[a, A], [b, B]]) { const [x, y] = scr(P), on = n === a ? 1 : prog(t, d * 0.45, 0.35);
      alpha(g, on, () => { at(g, x, y, 0, lerp(2, 1, out(on)), () => { heart(g, 0, 0, 26, c.accent); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); }); if (n === a) text(g, s.from, x, y + 52, 50, { font: HAND, color: m.ink, max: 320 }); }); }
    if (fly < 0.999) { const q = routePoint(a, b, fly + 0.01), r = routePoint(a, b, Math.max(0, fly - 0.01)); (short ? car : plane)(g, ...scr([px, py]), Math.atan2(q[1] - r[1], q[0] - r[0]), 1.6, '#fff'); }
    alpha(g, prog(t, d * 0.4, 0.5), () => fill(g, vgrad(g, [[0, m.land + '00'], [0.38, m.land], [1, m.land]], 400, H), 0, 400, W, 320));
    polaroid(g, s.p[0], 950, 340, 430, 0.05, prog(t, d * 0.5, 0.45), c.accent);
    alpha(g, prog(t, d * 0.45, 0.5), () => { const num = /^[\d.~\s:/-]+$/.test(s.text || ''); text(g, s.title, 400, 548, 100, { color: m.ink, bold: true, max: 620 }); text(g, s.text, 400, 636, num ? 32 : 52, { font: num ? MONO : HAND, color: m.ink, max: 620 }); });
  },

  album(g, t, s, c, d, i0) {
    paper(g, c.bg); if (s.snow) snowfall(g, t, 50);
    const n = s.p.length, L = n === 1 ? [[430, 355, 460, -0.04]] : n === 2 ? [[270, 330, 400, -0.07], [670, 385, 400, 0.05]] : [[232, 285, 340, -0.07], [640, 300, 340, 0.04], [1048, 285, 340, -0.03]];
    at(g, CX, CY, 0, 1 + t * 0.006, () => { g.translate(-CX, -CY); // 두 박마다 한 장씩 놓여요
      s.p.forEach((p, i) => polaroid(g, p, L[i][0], L[i][1], L[i][2], L[i][3] * (i0 % 2 ? -1 : 1), prog(t, i * BEAT * 2, 0.42), i % 2 ? '#f3c6a8' : c.accent)); });
    const [x, y, max] = n === 3 ? [CX, 600, 1000] : n === 2 ? [1070, 350, 350] : [940, 350, 480], gap = n === 3 ? 62 : 74;
    alpha(g, prog(t, BEAT, 0.6), () => { text(g, s.title, x, y - (s.text ? gap / 2 : 0), n === 2 ? 58 : 66, { color: c.ink, bold: true, max }); if (s.text) text(g, s.text, x, y + gap / 2 + 4, 52, { font: HAND, color: c.accent, max }); });
    if (s.snow) snowfall(g, t + 9, 30);
  },

  grid(g, t, s, c) {
    paper(g, c.bg);
    const k = back(prog(t, 0, 0.5)), dark = DARK(c), col = dark ? c.bg : '#fff';
    at(g, CX, lerp(1100, CY, k), lerp(0.1, -0.012, k), 1, () => {
      shadow(g, 44, 20); fill(g, dark ? '#fffaf2' : c.accent, -455, -338, 910, 676); noShadow(g);
      s.p.forEach((p, i) => { const w = 435, h = 288, x = -440 + (i % 2) * 445, y = -323 + (i >> 1) * 298, on = BEAT * (1 + i);
        fill(g, '#2b2430', x, y, w, h); if (t > on) { photo(g, p, x, y, w, h, 1.02); alpha(g, 1 - prog(t, on, 0.35), () => fill(g, '#fff', x, y, w, h)); } });
      text(g, s.title, -400, 301, 42, { font: MONO, color: col, bold: true, align: 'left', max: 500 }); text(g, s.text, 366, 302, 26, { font: MONO, color: col, align: 'right', max: 240 }); heart(g, 408, 301, 17, col);
    });
  },

  strip(g, t, s, c) {
    paper(g, c.bg);
    alpha(g, 0.15, () => { for (const y of [62, 658]) text(g, s.title, CX, y, 124, { font: MONO, color: c.accent, bold: true, max: 1240 }); });
    oneStrip(g, t, s, c, s.p, CY, -0.015, 392, 0, 1);
  },
  strip2(g, t, s, c) {
    paper(g, c.bg);
    for (let i = 0; i < 22; i++) heart(g, rnd(i) * W, (rnd(i + 20) * H + t * 20) % H, 10 + rnd(i + 3) * 14, i % 2 ? '#f4b48f' : '#f7cfa0');
    oneStrip(g, t, s, c, s.p.slice(0, 4), 186, -0.014, 238, 0, 1); oneStrip(g, t, s, c, s.p.slice(4), 534, 0.014, 238, BEAT * 4, -1);
  },

  postcard(g, t, s, c) {
    paper(g, c.bg);
    const k = out(prog(t, 0, 0.55));
    at(g, lerp(2000, CX, k), CY, lerp(0.25, -0.02, k), 1 + t * 0.006, () => {
      shadow(g, 44, 20); fill(g, '#fffaf0', -570, -312, 1140, 624); noShadow(g);
      photo(g, s.p[0], -548, -290, 590, 580, 1 + t * 0.015);
      const ink = '#4b3550', x = 78; text(g, s.title, x, -62, 52, { color: ink, bold: true, align: 'left', max: 460 });
      let fs = 58, lines = wrapText(g, s.text, `${fs}px ${HAND}`, 460); // 세 줄에 들어갈 때까지 글씨를 줄여요
      while (lines.length > 3 && fs > 30) { fs -= 4; lines = wrapText(g, s.text, `${fs}px ${HAND}`, 460); }
      const chars = Math.floor(prog(t, 0.7, 1.7) * lines.join('').length); let used = 0; // 손글씨가 써지듯이
      lines.slice(0, 3).forEach((l, i) => { text(g, l.slice(0, Math.max(0, chars - used)), x, 44 + i * 82, fs, { font: HAND, color: ink, align: 'left' }); used += l.length; });
      g.strokeStyle = '#dccfc0'; g.lineWidth = 2; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, 82 + i * 82); g.lineTo(540, 82 + i * 82); g.stroke(); }
      at(g, 470, -218, 0.04, 1, () => { g.fillStyle = c.accent; g.fillRect(-62, -58, 124, 146); g.fillStyle = '#fffaf0'; for (let i = 0; i < 8; i++) for (const q of [-62, 62]) { g.beginPath(); g.arc(q, -50 + i * 18.5, 5.5, 0, TAU); g.fill(); } heart(g, 0, 2, 38, '#fffaf0'); text(g, s.post, 0, 62, 24, { font: MONO, bold: true, max: 100 }); });
      const st = prog(t, BEAT * 3, 0.2);
      if (st) alpha(g, st * 0.85, () => at(g, 352, -198, -0.3, lerp(2, 1, st), () => { g.strokeStyle = '#3d3150'; g.lineWidth = 5; for (const r of [80, 56]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
        [...(s.stamp || '')].forEach((ch, i, all) => at(g, 0, 0, (i - (all.length - 1) / 2) * Math.min(0.27, 5.6 / all.length), 1, () => text(g, ch, 0, -67, 17, { font: MONO, color: '#3d3150', bold: true }))); text(g, s.year, 0, 2, 32, { font: MONO, color: '#3d3150', bold: true, max: 96 }); }));
    });
  },

  full(g, t, s, c, d) { heroText(g, s, t, hero(g, s.p[0], 1.02 + 0.10 * (t / d))); },

  film(g, t, s, c, d) {
    fill(g, '#1d181f'); fill(g, 'rgba(255,220,180,.06)');
    at(g, CX, CY, -0.035, 1, () => {
      const fw = 540, n = s.p.length, x0 = lerp(60, -60 - (n - 1) * fw, t / d);
      shadow(g, 50, 0, 0.6); fill(g, '#0b090c', -800, -285, 1600, 570); noShadow(g);
      g.fillStyle = '#efe6dc'; const off = ((x0 % 62) + 62) % 62; g.beginPath(); for (let x = -800 + off; x < 800; x += 62) for (const y of [-272, 236]) g.roundRect(x, y, 36, 36, 7); g.fill();
      for (let i = -1; i <= n; i++) { const j = (i + n) % n, x = x0 + i * fw; if (x > -1100 && x < 1100) { photo(g, s.p[j], x - fw / 2 + 10, -222, fw - 20, 444, 1, 8); text(g, `${String(j + 1).padStart(2, '0')}A`, x + fw / 2 - 24, 206, 18, { font: MONO, color: '#f2a65a', align: 'right' }); } }
    });
    const v = g.createLinearGradient(0, 0, W, 0); v.addColorStop(0, 'rgba(0,0,0,.6)'); v.addColorStop(0.16, 'rgba(0,0,0,0)'); v.addColorStop(0.84, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.6)'); fill(g, v); bottomText(g, s.title, t);
  },

  split(g, t, s, c, d) {
    fill(g, '#fffaf4');
    s.p.forEach((p, i) => { const k = out(prog(t, i * BEAT, 0.5)), w = (W - 48) / 3; if (k) photo(g, p, 12 + i * (w + 12), lerp(i % 2 ? H : -H, 12, k), w, H - 24, 1.05 + 0.06 * (t / d)); });
    bottomText(g, s.title, t);
  },

  words(g, t, s) {
    fill(g, vgrad(g, [[0, '#050914'], [0.6, '#101d3b'], [1, '#23375e']]));
    if (s.p[0]?.src) { smart(g, s.p[0], 0, 0, W, H, 1.02 + t * 0.012); fill(g, 'rgba(6,10,24,.62)'); }
    starsBg(g, t, 120);
    auroraLight(g, t, prog(t, 1.2, 1.8) * 0.8);
    alpha(g, prog(t, 0.2, 0.9), () => text(g, s.title, CX, 400, 78, { bold: true }));
  },

  aurora(g, t, s, c, d) {
    const n = s.p.length, one = d / n, i = Math.min(n - 1, Math.floor(t / one)), lt = t - i * one, f = prog(lt, 0, 0.9);
    fill(g, '#050914');
    if (i && f < 1) smart(g, s.p[i - 1], 0, 0, W, H, 1.09);
    alpha(g, i ? f : 1, () => smart(g, s.p[i], 0, 0, W, H, 1.09 - 0.07 * (lt / one)));
    auroraLight(g, t, 0.55 + 0.45 * Math.sin(prog(lt, 0, one) * Math.PI)); snowfall(g, t, 30); shade(g, 0.5);
    if (!i) heroText(g, s, t, [CX, 625]);
  },

  clip(g, t, s, c, d) {
    smart(g, s.p[0], 0, 0, W, H, 1.02 + 0.04 * (t / d)); fill(g, 'rgba(10,6,14,.14)');
    g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 5;
    for (const [x, y, a, b] of [[44, 44, 1, 1], [W - 44, 44, -1, 1], [44, H - 44, 1, -1], [W - 44, H - 44, -1, -1]]) { g.beginPath(); g.moveTo(x + a * 64, y); g.lineTo(x, y); g.lineTo(x, y + b * 64); g.stroke(); }
    if (t % 1.25 < 0.8) { g.fillStyle = '#ff4646'; g.beginPath(); g.arc(88, 90, 13, 0, TAU); g.fill(); }
    text(g, 'REC', 114, 91, 34, { font: MONO, align: 'left', bold: true }); text(g, `00:${String(Math.floor(t)).padStart(2, '0')}:${String(Math.floor(t * 30 % 30)).padStart(2, '0')}`, W - 76, 91, 30, { font: MONO, align: 'right' });
    alpha(g, prog(t, 0.4, 0.5), () => { shadow(g, 14, 3, 0.8); text(g, s.text, CX, 632, 68, { font: HAND }); });
  },

  float(g, t, s, c) {
    fill(g, vgrad(g, [[0, '#1e1826'], [1, '#4a3548']]));
    for (let i = 0; i < 26; i++) alpha(g, 0.14, () => { g.fillStyle = c.accent; g.beginPath(); g.arc((rnd(i) * W - t * 16 + W) % W, rnd(i + 9) * H, 4 + rnd(i + 2) * 18, 0, TAU); g.fill(); });
    s.p.forEach((p, i) => { const x = 200 + i * 262 - t * 128, up = i % 2, w = 272 + rnd(i + 4) * 50, h = w * (up ? 0.86 : 1.12); if (x > -260 && x < W + 260) at(g, x, up ? 505 : 230, Math.sin(t * 0.5 + i * 2) * 0.06, 1, () => { shadow(g, 30, 14, 0.5); fill(g, '#fffaf2', -w / 2 - 9, -h / 2 - 9, w + 18, h + 18); noShadow(g); photo(g, p, -w / 2, -h / 2, w, h); }); });
    alpha(g, Math.min(prog(t, 0.2, 0.7), 1 - prog(t, 3.4, 0.7)), () => { fill(g, vgrad(g, [[0, 'rgba(30,20,36,0)'], [1, 'rgba(30,20,36,.92)']], 500, H), 0, 500, W, 220); text(g, s.title, CX, 645, 62, { bold: true }); });
  },

  slate(g, t, s) {
    smart(g, s.p[0], 0, 0, W, H, 1.02 + t * 0.03); alpha(g, 1 - prog(t, BEAT * 4, 0.5), () => fill(g, 'rgba(20,6,12,.4)'));
    const shut = prog(t, BEAT * 2 - 0.14, 0.14), leave = prog(t, BEAT * 3.6, 0.5), k = back(prog(t, 0, 0.5));
    at(g, CX, lerp(1200, 405, k) + inOut(leave) * 700, -0.03, 1, () => {
      const stripes = (y) => { g.save(); g.beginPath(); g.rect(-330, y, 660, 74); g.clip(); fill(g, '#fffaf2', -330, y, 660, 74); g.fillStyle = '#17131a'; for (let x = -380; x < 370; x += 116) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 58, y); g.lineTo(x + 98, y + 74); g.lineTo(x + 40, y + 74); g.fill(); } g.restore(); };
      shadow(g, 40, 20, 0.5); fill(g, '#17131a', -330, -170, 660, 420); noShadow(g); stripes(-170);
      g.save(); g.translate(-320, -176); g.rotate(-0.3 * (1 - shut)); g.translate(320, 176); stripes(-250); g.restore();
      text(g, s.title, 0, -14, 78, { bold: true, max: 580 }); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-300, 62); g.lineTo(300, 62); g.stroke();
      [['SCENE', s.scene], ['TAKE', s.take], ['CAST', s.cast]].forEach(([a, b], i) => { text(g, a, -200 + i * 200, 108, 24, { font: MONO, color: '#c9bfca' }); text(g, b, -200 + i * 200, 170, 52, { font: i === 2 ? HAND : MONO, bold: i < 2, max: 188 }); });
    });
  },

  cinema(g, t, s, c, d) {
    fill(g, '#120810');
    const n = s.p.length, one = d / n, i = Math.min(n - 1, Math.floor(t / one)), lt = t - i * one, X = 215, Y = 74, w = 850, h = 478;
    const beam = g.createRadialGradient(CX, 310, 60, CX, 310, 760); beam.addColorStop(0, 'rgba(255,225,180,.36)'); beam.addColorStop(1, 'rgba(255,225,180,0)'); fill(g, beam);
    shadow(g, 60, 0, 0.8); fill(g, '#000', X - 10, Y - 10, w + 20, h + 20); noShadow(g);
    smart(g, s.p[i], X, Y, w, h, 1.02 + 0.05 * (lt / one)); alpha(g, 1 - prog(lt, 0, 0.4), () => fill(g, '#000', X, Y, w, h));
    alpha(g, prog(lt, 0.4, 0.4), () => { fill(g, vgrad(g, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,.85)']], Y + h - 140, Y + h), X, Y + h - 140, w, 140); text(g, [s.line0, s.line1][i], CX, Y + h - 46, 40, { color: '#fff6da', max: 780 }); });
    const open = inOut(prog(t, 0, 1)); // 커튼
    for (const side of [-1, 1]) { const cw = lerp(650, 150, open), x = side < 0 ? 0 : W - cw; for (let j = 0; j < 8; j++) fill(g, j % 2 ? '#7d1d2f' : '#96263a', x + j * cw / 8, 0, cw / 8 + 1, 600); }
    fill(g, '#6a1626', 0, 0, W, 44); g.fillStyle = '#e4ad4a'; g.beginPath(); for (let x = 20; x < W; x += 40) { g.moveTo(x + 8, 46); g.arc(x, 46, 8, 0, TAU); } g.fill();
    for (let r = 0; r < 2; r++) for (let x = -40 + r * 60; x < W + 60; x += 124) { rr(g, x, 590 + r * 72, 108, 200, 32); g.fillStyle = ['#2c101c', '#1c0911'][r]; g.fill(); }
    g.fillStyle = '#070307'; const bob = Math.sin(t * TAU / (BEAT * 4)) * 3; // 나란히 앉은 토끼와 곰
    for (const [x, r] of [[558, -0.12], [602, 0.12]]) at(g, x, 556 + bob, r, 1, () => { g.beginPath(); g.ellipse(0, 0, 15, 40, 0, 0, TAU); g.fill(); });
    for (const [x, y, r] of [[580, 632 + bob, 52], [700, 632 - bob, 54], [662, 588 - bob, 19], [738, 588 - bob, 19]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
    for (const x of [580, 700]) { rr(g, x - 62, 668, 124, 200, 44); g.fill(); }
  },

  neon(g, t, s) {
    smart(g, s.p[0], 0, 0, W, H, 1.02 + t * 0.012); fill(g, 'rgba(22,6,30,.45)');
    const on = t < 0.35 ? 0.15 : t < 0.5 ? 1 : t < 0.68 ? 0.2 : t > 2.5 && t < 2.58 ? 0.45 : 1;
    alpha(g, on, () => { g.lineWidth = 9; g.shadowBlur = 44; g.shadowColor = '#ff4f9a'; g.strokeStyle = '#ffd3e6'; heartPath(g, CX, 385, 430); g.stroke(); g.stroke();
      g.shadowColor = '#ffb23e'; g.shadowBlur = 36; for (let i = 0; i < 2; i++) text(g, s.title, CX, 345, 124, { font: HAND, color: '#fff0cf', max: 420 }); });
  },

  stars(g, t, s, c, d) {
    const n = s.p.length, one = d / n, i = Math.min(n - 1, Math.floor(t / one)), lt = t - i * one, f = prog(lt, 0, 0.8);
    if (i && f < 1) smart(g, s.p[i - 1], 0, 0, W, H, 1.08);
    alpha(g, i ? f : 1, () => smart(g, s.p[i], 0, 0, W, H, 1.02 + 0.06 * (lt / one)));
    g.save(); g.beginPath(); g.rect(0, 0, W, 360); g.clip(); alpha(g, 0.7, () => starsBg(g, t, 120)); g.restore();
    for (let j = 0; j < Math.floor(d / 1.25); j++) { const k = prog(t, j * 1.25 + 0.2, 0.8); if (k > 0 && k < 1) { const x = lerp(rnd(j) * 700 + 560, rnd(j) * 700 - 60, k), y = lerp(20 + rnd(j + 5) * 120, 260 + rnd(j + 5) * 120, k); alpha(g, Math.sin(k * Math.PI), () => { const q = g.createLinearGradient(x, y, x + 200, y - 80); q.addColorStop(0, '#fff'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.strokeStyle = q; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 200, y - 80); g.stroke(); }); } }
    shade(g); heroText(g, s, t, [CX, 625]);
  },

  magazine(g, t, s, c, d) {
    paper(g, c.bg);
    const k = back(prog(t, 0, 0.55));
    at(g, lerp(-400, 375, k), CY, -0.035, 1, () => {
      const w = 480, h = 650; shadow(g, 50, 22, 0.4); fill(g, '#fff', -w / 2, -h / 2, w, h); noShadow(g);
      photo(g, s.p[0], -w / 2, -h / 2, w, h, 1.12 - 0.09 * (t / d));
      fill(g, vgrad(g, [[0, 'rgba(40,18,60,.6)'], [0.3, 'rgba(40,18,60,0)'], [0.75, 'rgba(40,18,60,0)'], [1, 'rgba(40,18,60,.55)']], -h / 2, h / 2), -w / 2, -h / 2, w, h);
      text(g, s.title, 0, -262, 96, { bold: true, max: 440 }); text(g, s.issue, -218, -204, 18, { font: MONO, align: 'left', max: 210 }); text(g, s.tag, 218, -204, 19, { align: 'right', max: 210 });
      fill(g, '#fff', 118, 232, 100, 70); g.fillStyle = '#111'; for (let i = 0, x = 126; x < 206; i++) { const b = 2 + Math.floor(rnd(i + 90) * 3) * 2; g.fillRect(x, 240, b, 44); x += b + 3; } text(g, 'NO. 0001', 168, 293, 10, { font: MONO, color: '#111' });
    });
    [s.line0, s.line1, s.line2].forEach((l, i) => { const p = out(prog(t, BEAT * (1 + i), 0.4)); alpha(g, p, () => { text(g, l, lerp(800, 700, p), [270, 400, 478][i], i ? 48 : 116, { align: 'left', bold: true, color: i ? c.ink : c.accent, max: 540 }); }); });
    if (s.line0) alpha(g, prog(t, BEAT, 0.4), () => fill(g, c.accent, 702, 338, 90, 6));
  },

  kisscam(g, t, s, c, d) {
    fill(g, vgrad(g, [[0, '#150a26'], [0.7, '#3a1d63'], [1, '#6d3aa6']]));
    for (let i = 0; i < 7; i++) alpha(g, 0.13, () => at(g, 80 + i * 187, -40, Math.sin(t * 1.1 + i) * 0.4, 1, () => { g.fillStyle = '#fff3c9'; g.beginPath(); g.moveTo(-12, 0); g.lineTo(12, 0); g.lineTo(130, 900); g.lineTo(-130, 900); g.fill(); }));
    const i = t < d / 2 ? 0 : 1, lt = t - i * d / 2, pop = 1 + 0.05 * Math.exp(-((t % BEAT) * 7));
    g.strokeStyle = '#120a1e'; g.lineWidth = 8; for (const x of [430, 850]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 50); g.stroke(); }
    shadow(g, 50, 20, 0.6); rr(g, 210, 36, 860, 640, 26); g.fillStyle = '#120a1e'; g.fill(); noShadow(g);
    photo(g, s.p[i], 236, 124, 808, 456, 1.02 + 0.05 * lt / d, 8); alpha(g, 1 - prog(lt, 0, 0.25), () => fill(g, '#fff', 236, 124, 808, 456));
    at(g, CX, 372, 0, pop, () => { g.strokeStyle = '#ff5f9e'; g.lineWidth = 15; g.shadowColor = '#ff5f9e'; g.shadowBlur = 26; heartPath(g, 0, 0, 290); g.stroke(); });
    text(g, s.title, CX, 82, 60, { font: MONO, color: '#ffd257', bold: true, spacing: 8 });
    g.save(); g.beginPath(); g.rect(236, 590, 808, 76); g.clip(); if (s.text) text(g, Array(Math.max(4, Math.ceil(60 / s.text.length))).fill(s.text).join('   ♥   '), 1000 - t * 190, 628, 44, { color: '#ffd257', align: 'left', bold: true, max: 0 }); g.restore();
    for (let j = 0; j < 60; j++) at(g, rnd(j) * W + Math.sin(t * 2 + j) * 20, (rnd(j + 5) * H + t * (120 + rnd(j + 8) * 160)) % H, t * 3 + j, 1, () => fill(g, ['#ffd257', '#ff5f9e', '#fff', '#9c7bff'][j % 4], -6, -10, 12, 20));
  },

  beat(g, t, s, c, d) {
    // 앞 8박은 두 박에 한 장, 그다음은 한 박에 한 장. 네 박마다 두 장이나 세 장이 같이 나와요
    const b = Math.floor(t / BEAT + 1e-6), i = b < 8 ? b >> 1 : b - 4, lt = b < 8 ? t - (b >> 1) * 2 * BEAT : t - b * BEAT, n = s.p.length, z = 1.02 + 0.13 * (1 - out(prog(lt, 0, 0.3)));
    const kind = b < 8 ? 1 : (i % 4 === 3 ? (i % 8 === 7 ? 3 : 2) : 1), P = (k) => s.p[(i * 2 + k * 5 + (i >= n / 2 ? 1 : 0)) % n], w = (W - (kind - 1) * 10) / kind;
    fill(g, '#fff');
    if (kind === 1) smart(g, P(0), 0, 0, W, H, z); else for (let k = 0; k < kind; k++) photo(g, P(k), k * (w + 10), 0, w, H, z);
    alpha(g, 0.45 * (1 - prog(lt, 0, 0.16)), () => fill(g, '#fff'));
    if (b >= 28) { const k = prog(t, BEAT * 28, BEAT * 4); at(g, CX, CY + 10, 0, 0.4 + k * 0.9 + 0.12 * Math.exp(-lt * 8), () => heart(g, 0, 0, 190, 'rgba(255,106,106,.92)')); }
    bottomText(g, s.title, t);
  },

  heart(g, t, s, c) {
    paper(g, c.bg);
    const rows = [[1, 2, 4, 5], [0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6], [1, 2, 3, 4, 5], [2, 3, 4], [3]], z = 104, cells = rows.flatMap((r, y) => r.map((x) => [x, y])), k0 = 1 + 0.03 * Math.max(0, Math.sin((t - 3.6) * TAU / (BEAT * 2))) * prog(t, 3.6, 0.5);
    at(g, 420, CY, 0, k0, () => cells.forEach(([x, y], i) => { const k = prog(t, 0.1 + rnd(i + 3) * 2.8, 0.45); if (!k) return; const e = out(k), X = (x - 3) * z, Y = (y - 2.5) * z, a = rnd(i) * TAU;
      alpha(g, k * 2, () => at(g, X + Math.cos(a) * 1000 * (1 - e), Y + Math.sin(a) * 700 * (1 - e), (1 - e) * 2 * (rnd(i + 8) - 0.5), lerp(2.2, 1, e), () => { fill(g, '#fff', -z / 2 + 2, -z / 2 + 2, z - 4, z - 4); photo(g, s.p[Math.floor(i * s.p.length / cells.length)], -z / 2 + 5, -z / 2 + 5, z - 10, z - 10); })); }));
    alpha(g, prog(t, 3.4, 0.8), () => { text(g, s.title, 1030, 330, 60, { color: c.ink, bold: true, max: 420 }); text(g, s.text, 1030, 410, 30, { font: MONO, color: c.accent, max: 420 }); });
  },

  ending(g, t, s, c, d) {
    const [x, y0] = hero(g, s.p[0], 1.08 - 0.06 * (t / d)), y = x < CX ? 300 : 470;
    alpha(g, prog(t, 1.2, 1.2), () => fill(g, x < CX ? 'rgba(45,25,50,.18)' : vgrad(g, [[0, 'rgba(45,25,50,.05)'], [0.45, 'rgba(45,25,50,.2)'], [0.75, 'rgba(45,25,50,.75)'], [1, 'rgba(45,25,50,.85)']])));
    alpha(g, prog(t, 1.5, 1), () => { shadow(g, 16, 2, 0.6); text(g, s.title, x, y, 62, { bold: true, max: 560, gap: 1.5 }); });
    alpha(g, prog(t, 2.8, 0.8), () => { shadow(g, 12, 2, 0.6); text(g, s.brand, x, y - 128, 28, { bold: true, spacing: 5 }); });
    alpha(g, prog(t, 2.4, 0.8), () => { heart(g, x, y + 125, 23 + 3 * Math.sin(t * 5), c.accent); text(g, s.text, x, y + 182, 30, { font: MONO, max: 560 }); });
    alpha(g, prog(t, d - 1.3, 1.2), () => fill(g, '#000'));
  },
};

// 가로로 네 장이 이어진 네컷. ph 는 사진 높이, from 은 들어오는 쪽(1 왼쪽, -1 오른쪽)
function oneStrip(g, t, s, c, photos, y, rot, ph, delay, from) {
  const k = out(prog(t, delay ? delay - 0.5 : 0, 0.6)), pw = 286, h = ph + 82;
  if (!k) return;
  at(g, lerp(-from * 700, CX, k), y, rot, 1, () => {
    shadow(g, 40, 18, 0.4); fill(g, '#fffdf8', -600, -h / 2, 1200, h); noShadow(g);
    photos.forEach((p, i) => { const x = -584 + i * 294, top = -h / 2 + 16, on = delay + BEAT * (1 + i); fill(g, '#2b2430', x, top, pw, ph); if (t > on) { photo(g, p, x, top, pw, ph, 1.02); alpha(g, 1 - prog(t, on, 0.35), () => fill(g, '#fff', x, top, pw, ph)); } });
    text(g, s.title, -580, h / 2 - 32, 34, { font: MONO, color: DARK(c) ? '#16233f' : c.ink, bold: true, align: 'left', max: 760 }); text(g, s.text, 580, h / 2 - 31, 22, { font: MONO, color: '#8d7d87', align: 'right', max: 360 });
  });
}
