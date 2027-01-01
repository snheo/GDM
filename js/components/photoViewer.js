// 사진 전체화면 보기. 두 손가락으로 벌리거나, 두 번 누르거나, 마우스 휠로 확대하고 끌어서 옮겨요.
// 오른쪽 위 X, 뒤로가기, Esc 로 닫아요.
import { ic } from '../icons.js';
import { esc } from '../utils.js';

const MAX = 5, DOUBLE = 2.5;

export function showPhoto(src, alt = '') {
  if (document.querySelector('.pview')) return;
  const el = document.createElement('div');
  el.className = 'pview';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '사진 크게 보기');
  el.innerHTML = `<div class="stage"><img src="${src}" alt="${esc(alt)}" draggable="false"></div><button type="button" class="x" aria-label="닫기">${ic('x')}</button>`;
  const stage = el.querySelector('.stage'), img = stage.querySelector('img');

  let scale = 1, x = 0, y = 0, moved = 0, tappedAt = 0;
  const points = new Map(); // 누르고 있는 손가락들. 좌표는 화면 가운데가 (0,0)

  const apply = () => { // 사진이 화면 밖으로 끌려 나가지 않게 가둬요
    const mx = Math.max(0, (img.offsetWidth * scale - stage.clientWidth) / 2), my = Math.max(0, (img.offsetHeight * scale - stage.clientHeight) / 2);
    x = Math.min(mx, Math.max(-mx, x)); y = Math.min(my, Math.max(-my, y));
    img.style.transform = `translate(${x}px,${y}px) scale(${scale})`;
  };
  const zoomAt = (next, [px, py]) => { // 누른 곳이 그대로 있게 확대해요
    const k = Math.min(MAX, Math.max(1, next)) / scale;
    x = px - (px - x) * k; y = py - (py - y) * k; scale *= k;
    apply();
  };
  const at = (e) => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];

  stage.addEventListener('pointerdown', (e) => {
    try { stage.setPointerCapture(e.pointerId); } catch { /* 이미 끝난 손가락 */ }
    if (!points.size) moved = 0;
    points.set(e.pointerId, at(e));
  });
  stage.addEventListener('pointermove', (e) => {
    const prev = points.get(e.pointerId);
    if (!prev) return;
    const now = at(e);
    if (points.size === 2) {
      const other = [...points].find(([id]) => id !== e.pointerId)[1], from = mid(prev, other), to = mid(now, other);
      x += to[0] - from[0]; y += to[1] - from[1];
      zoomAt(scale * dist(now, other) / dist(prev, other), to);
      moved = 99;
    } else {
      moved += Math.abs(now[0] - prev[0]) + Math.abs(now[1] - prev[1]);
      if (scale > 1) { x += now[0] - prev[0]; y += now[1] - prev[1]; apply(); }
    }
    points.set(e.pointerId, now);
  });
  const up = (e) => {
    if (!points.delete(e.pointerId) || points.size || moved > 8 || e.type === 'pointercancel') return;
    if (e.timeStamp - tappedAt < 300) { tappedAt = 0; zoomAt(scale > 1 ? 1 : DOUBLE, at(e)); } else tappedAt = e.timeStamp;
  };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up);
  stage.addEventListener('wheel', (e) => { e.preventDefault(); zoomAt(scale * Math.exp(-e.deltaY * 0.0015), at(e)); }, { passive: false });

  const onKey = (e) => { if (e.key === 'Escape') history.back(); };
  const close = () => {
    window.removeEventListener('popstate', close);
    window.removeEventListener('hashchange', close);
    document.removeEventListener('keydown', onKey);
    el.remove();
  };
  history.pushState({ ...history.state, picture: true }, ''); // 뒤로가기가 화면을 옮기지 않고 사진만 닫게
  window.addEventListener('popstate', close);
  window.addEventListener('hashchange', close);
  document.addEventListener('keydown', onKey);
  el.querySelector('.x').addEventListener('click', () => history.back(), { once: true });
  document.getElementById('app').append(el);
}
