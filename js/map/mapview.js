// 지도 그림(SVG)을 만드는 파일. 실제 지도 타일 대신 "오프라인 지도 느낌의 예시 그림" 위에
// 일정 장소들을 번호 핀과 경로선으로 그려요. (실제 앱에서는 MapLibre + 오프라인 지도 파일로 교체)
import { esc } from '../utils.js';

// 배경(바다, 강, 공원, 길)
export function baseMap() {
  let r = '<rect x="-400" y="-400" width="1160" height="1240" fill="var(--land)"/>';
  for (let x = -400; x < 760; x += 46) r += `<line x1="${x}" y1="-400" x2="${x + (x % 92 ? 8 : -6)}" y2="840" stroke="var(--road)" stroke-width="${x % 138 === 0 ? 4.5 : 2.2}"/>`;
  for (let y = -400; y < 840; y += 40) r += `<line x1="-400" y1="${y}" x2="760" y2="${y + (y % 80 ? -6 : 7)}" stroke="var(--road)" stroke-width="${y % 120 === 0 ? 4.5 : 2.2}"/>`;
  r += '<path d="M-400 330 C-100 330 20 345 70 372 C110 395 150 440 170 840 L-400 840Z" fill="var(--water)"/>';
  r += '<rect x="22" y="372" width="64" height="44" rx="14" fill="var(--land)"/><line x1="30" y1="394" x2="78" y2="394" stroke="var(--road)" stroke-width="5"/>';
  r += '<path d="M-400 205 C-100 215 100 175 200 188 S360 150 760 130" fill="none" stroke="var(--water)" stroke-width="12"/>';
  [[240, 150, 32], [296, 226, 28], [92, 96, 26], [310, 60, 22]].forEach((p) => { r += `<circle cx="${p[0]}" cy="${p[1]}" r="${p[2]}" fill="var(--park)"/>`; });
  r += '<path d="M-400 250 L300 300 L760 260" fill="none" stroke="var(--ink2)" stroke-opacity=".35" stroke-width="2" stroke-dasharray="6 5"/>';
  return r;
}

// 점들을 부드러운 곡선으로 잇기 (d: 전체 경로, segs: 구간별 경로)
export function smoothPath(pts) {
  const segs = []; let d = `M${pts[0].x} ${pts[0].y}`;
  const f = (n) => n.toFixed(1);
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const s = `C${f(p1.x + (p2.x - p0.x) / 6)} ${f(p1.y + (p2.y - p0.y) / 6)} ${f(p2.x - (p3.x - p1.x) / 6)} ${f(p2.y - (p3.y - p1.y) / 6)} ${p2.x} ${p2.y}`;
    d += s; segs.push(`M${p1.x} ${p1.y}${s}`);
  }
  return { d, segs };
}

// 모든 점이 화면에 들어오도록 보이는 영역 계산
export function fitBox(pts, aspect, pad) {
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  let x = Math.min(...xs) - pad, y = Math.min(...ys) - pad;
  let w = Math.max(...xs) - Math.min(...xs) + 2 * pad, h = Math.max(...ys) - Math.min(...ys) + 2 * pad;
  if (w / h < aspect) { const nw = h * aspect; x -= (nw - w) / 2; w = nw; } else { const nh = w / aspect; y -= (nh - h) / 2; h = nh; }
  return { x, y, w, h };
}

// points: [{ id, name, x, y, done }]
// opts: { aspect, pad, sel(선택한 id), loc({x,y}), sim(true면 이동 점 포함), id, label }
export function mapSVG(points, opts = {}) {
  if (points.length < 2) return '';
  const b = fitBox(points, opts.aspect || 1, opts.pad || 46);
  const k = b.w / 360; // 화면 크기가 달라져도 핀 크기가 비슷하게 보이도록 하는 배율
  const { d, segs } = smoothPath(points);
  let s = `<svg id="${opts.id || 'msvg'}" viewBox="${b.x.toFixed(1)} ${b.y.toFixed(1)} ${b.w.toFixed(1)} ${b.h.toFixed(1)}" role="img" aria-label="${esc(opts.label || '이동 경로 지도 (예시)')}">`;
  s += baseMap();
  s += `<path id="route" d="${d}" fill="none" stroke="var(--surface)" stroke-width="${8 * k}" stroke-linecap="round" stroke-linejoin="round"/>`;
  s += `<path d="${d}" fill="none" stroke="var(--brand)" stroke-opacity=".38" stroke-width="${4 * k}" stroke-linecap="round" stroke-dasharray="${k} ${9 * k}"/>`;
  s += `<path id="trail" d="${d}" fill="none" stroke="var(--brand)" stroke-width="${5 * k}" stroke-linecap="round" style="stroke-dasharray:0 9999"/>`;
  segs.forEach((sd, i) => { s += `<path class="segp" data-i="${i}" d="${sd}" fill="none" stroke="none"/>`; });
  points.forEach((p, n) => {
    const sel = p.id === opts.sel, r = (sel ? 13 : 10.5) * k;
    s += `<g class="mk" data-action="pick-marker" data-id="${p.id}"><circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${sel ? 'var(--accent)' : p.done ? 'var(--ink2)' : 'var(--brand)'}" stroke="#fff" stroke-width="${2.5 * k}"/>` +
      `<text x="${p.x}" y="${p.y + 4 * k}" text-anchor="middle" font-size="${11 * k}" font-weight="700" fill="${sel ? '#2a1a00' : '#fff'}" style="pointer-events:none">${n + 1}</text></g>`;
    if (sel) {
      const w = (p.name.length * 11 + 16) * k;
      s += `<g style="pointer-events:none"><rect x="${p.x - w / 2}" y="${p.y - r - 26 * k}" width="${w}" height="${21 * k}" rx="${8 * k}" fill="var(--surface)" stroke="var(--line)" stroke-width="${k}"/><text x="${p.x}" y="${p.y - r - 11.5 * k}" text-anchor="middle" font-size="${11.5 * k}" font-weight="700" fill="var(--ink)">${esc(p.name)}</text></g>`;
    }
  });
  if (opts.loc) s += `<g><circle class="pulse" cx="${opts.loc.x}" cy="${opts.loc.y}" r="${16 * k}" fill="var(--info)"/><circle cx="${opts.loc.x}" cy="${opts.loc.y}" r="${7 * k}" fill="var(--info)" stroke="#fff" stroke-width="${3 * k}"/></g>`;
  if (opts.sim) s += `<g id="veh" transform="translate(${points[0].x},${points[0].y})"><circle r="${10 * k}" fill="var(--accent)" stroke="#fff" stroke-width="${3 * k}"/><circle r="${3.5 * k}" fill="#2a1a00"/></g>`;
  return s + '</svg>';
}

// 숙소 주변처럼 한 곳만 보여주는 작은 지도
export function pinMap(x, y, label) {
  return `<svg viewBox="${x - 65} ${y - 50} 130 100" role="img" aria-label="${esc(label)}">${baseMap()}<circle cx="${x}" cy="${y}" r="9" fill="var(--accent)" stroke="#fff" stroke-width="3"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="10" font-weight="700" fill="#2a1a00">숙</text></svg>`;
}
