// 사진을 올리기 전까지 보여 주는 임시 그림
import { rnd, fill, cloud, TAU } from './base.js';

const TEMP = {
  air: ['#7fb4e6', '#d9ecfa', '#ffffff'], city: ['#f2b9a0', '#8f9fc4', '#56658f'], sea: ['#9ad6e4', '#4aa3c0', '#f3dfb6'], snow: ['#a9c3e6', '#e6eefa', '#ffffff'], food: ['#f6c98f', '#e08b5a', '#fff3df'],
  wood: ['#bfe0d0', '#5f9a7c', '#2f6350'], desert: ['#f7b98a', '#d98457', '#a8593c'], shop: ['#f9b8cf', '#c98be0', '#fff0f6'], night: ['#141a3c', '#3a3470', '#0d1024'],
};
export function tempPicture(kind) {
  const [a, b, d] = TEMP[kind] || TEMP.city, w = 800, h = 600, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, a); gr.addColorStop(1, b); fill(g, gr, 0, 0, w, h);
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  const hill = (y, k, c, p) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 10) g.lineTo(x, y - Math.sin(x / 90 + p) * k - Math.sin(x / 37 + p * 2) * k * 0.3); g.lineTo(w, h); g.fill(); };
  if (kind === 'air') { dot(560, 130, 50, '#fff6d8'); for (const [x, y, s] of [[180, 480, 1.7], [430, 540, 1.9], [660, 480, 1.6], [330, 330, 0.8]]) cloud(g, x, y, s, 0.95); }
  else if (kind === 'city' || kind === 'night') { if (kind === 'night') for (let i = 0; i < 70; i++) dot(rnd(i) * w, rnd(i + 5) * 300, 1.7, '#fff'); else dot(300, 130, 46, '#ffe9cf'); for (let i = 0; i < 16; i++) { const t = 130 + rnd(i + 2) * 220, x = i * 52 - 6; fill(g, i % 2 ? d : kind === 'night' ? '#1b1f45' : '#6f7fae', x, h - t, 50, t); for (let y = h - t + 14; y < 580; y += 26) for (const q of [9, 29]) if (rnd(i * 31 + y + q) > 0.4) fill(g, kind === 'night' ? '#ffd98a' : 'rgba(255,240,215,.75)', x + q, y, 11, 13); } }
  else if (kind === 'sea') { dot(500, 170, 54, '#fff3cf'); fill(g, b, 0, 290, w, 200); for (let i = 0; i < 16; i++) fill(g, 'rgba(255,255,255,.5)', rnd(i) * 740, 302 + i * 10, 40 + rnd(i + 3) * 60, 4); hill(475, 10, d, 1); }
  else if (kind === 'snow') { hill(360, 40, '#cfdef3', 0); hill(440, 26, '#fff', 2); g.fillStyle = '#4d6f7c'; for (const [x, y, s] of [[160, 440, 1.2], [260, 440, 0.8], [560, 430, 1.4], [680, 440, 1]]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x, y - (110 - i * 26) * s); g.lineTo(x - (24 + i * 9) * s, y - (55 - i * 26) * s); g.lineTo(x + (24 + i * 9) * s, y - (55 - i * 26) * s); g.fill(); } for (let i = 0; i < 60; i++) dot(rnd(i) * w, rnd(i + 8) * h, 2 + rnd(i + 4) * 3, 'rgba(255,255,255,.9)'); }
  else if (kind === 'food') { dot(400, 310, 190, d); dot(400, 310, 148, '#fbe3c0'); dot(350, 280, 52, '#d9553d'); dot(450, 280, 46, '#7ba05b'); dot(400, 360, 56, '#e7a13a'); fill(g, '#fff', 160, 160, 10, 300); fill(g, '#fff', 630, 160, 10, 300); }
  else if (kind === 'wood') { hill(330, 60, '#8dbfa5', 0); hill(430, 40, b, 2); hill(520, 20, d, 4); dot(560, 120, 44, '#fff3cf'); }
  else if (kind === 'desert') { dot(340, 240, 76, '#ffe6b8'); hill(400, 36, b, 1); hill(490, 20, d, 3); g.strokeStyle = '#6b4a3a'; g.lineWidth = 15; g.lineCap = 'round'; g.beginPath(); g.moveTo(520, 480); g.lineTo(520, 340); g.moveTo(520, 390); g.lineTo(475, 325); g.moveTo(520, 370); g.lineTo(570, 300); g.stroke(); for (const [x, y] of [[520, 325], [470, 312], [575, 288]]) dot(x, y, 25, '#6f8f5a'); }
  else for (const [x, y, bw, bh, q] of [[220, 230, 160, 220, '#fff0f6'], [420, 260, 170, 200, '#8f56c0'], [330, 350, 150, 160, '#ffd257']]) { fill(g, q, x, y, bw, bh); g.strokeStyle = q; g.lineWidth = 9; g.beginPath(); g.arc(x + bw / 2, y, bw * 0.24, Math.PI, 0); g.stroke(); }
  return cv;
}
