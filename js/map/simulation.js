// 이동 시뮬레이션(애니메이션) 공용 모듈. 지도 화면과 일정 타임라인(지도 연동)이 같이 써요.
//  - 지도 위의 경로를 따라 점이 이동하고, 지나온 길은 진한 선으로 채워져요.
//  - 재생/정지 버튼, 진행도 막대(끌어서 이동), 지금 어느 구간인지 안내 글이 있어요.
//  - 장소를 하나 지날 때마다 onStep(장소) 가 호출돼요. (타임라인은 이걸로 해당 카드를 강조해요)
// 화면 안에 아래 id 를 가진 요소가 있어야 해요: #route #trail #veh .segp(구간) / #playbtn #simr #simt #siminfo
// → simControls() 가 컨트롤 부분 HTML 을 만들어 줘요. (지도 그림은 mapSVG(..., { sim: true }))
import { ic } from '../icons.js';

const SECONDS = 10; // 전체 경로를 이동하는 데 걸리는 시간

export const simControls = () => `<div class="card"><div class="sim"><button class="btn sm" id="playbtn" data-action="play" aria-label="재생 또는 정지">${ic('play', 'sm fill')}</button>
  <input type="range" id="simr" min="0" max="1000" value="0" aria-label="이동 시뮬레이션 진행도"><span class="tiny num muted" id="simt">0%</span></div>
  <div class="small" id="siminfo" style="margin-top:8px"></div></div>`;

export function createSimulator() {
  const s = { p: 0, playing: false, raf: 0, last: 0, len: 0, cum: [], pts: [], root: null, step: -1, onStep: null, route: null, trail: null, veh: null, range: null };

  const setIcon = (playing) => { const b = s.root?.querySelector('#playbtn'); if (b) b.innerHTML = ic(playing ? 'pause' : 'play', 'sm fill'); };

  // 지나가고 있는 장소의 핀만 강조색으로 바꿔요 (원래 색은 처음에 기억해 둬요)
  function paintMarkers(i) {
    s.root.querySelectorAll('.mk').forEach((g) => {
      const c = g.querySelector('circle');
      if (!c.dataset.fill0) c.dataset.fill0 = c.getAttribute('fill');
      c.setAttribute('fill', s.pts[i] && g.dataset.id === s.pts[i].id ? 'var(--accent)' : c.dataset.fill0);
    });
  }

  function set(p) {
    s.p = p;
    const pt = s.route.getPointAtLength(p * s.len);
    s.veh.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)})`);
    s.trail.style.strokeDasharray = `${p * s.len} ${s.len + 10}`;
    s.range.value = Math.round(p * 1000);
    let i = 0; s.cum.forEach((c, n) => { if (c <= p * s.len + 0.01) i = n; });
    const last = s.pts.length - 1, nx = s.pts[Math.min(i + 1, last)];
    s.root.querySelector('#siminfo').textContent = p >= 0.999 ? `${s.pts[last].name} 도착` : `${s.pts[i].name} → ${nx.name} 이동 중`;
    s.root.querySelector('#simt').textContent = `${Math.round(p * 100)}%`;
    const cur = p >= 0.999 ? last : i;
    if (cur !== s.step) { s.step = cur; paintMarkers(cur); s.onStep?.(s.pts[cur], cur); }
  }

  function loop(ts) {
    if (!s.playing) return;
    const dt = (ts - s.last) / 1000; s.last = ts;
    const p = Math.min(1, s.p + dt / SECONDS);
    set(p);
    if (p >= 1) { s.playing = false; setIcon(false); return; }
    s.raf = requestAnimationFrame(loop);
  }

  return {
    // 화면을 그린 뒤(mount) 한 번 호출해요. pts: 장소 목록 [{id, name, ...}] (경로 순서)
    init(root, pts, { onStep } = {}) {
      s.root = root; s.pts = pts; s.onStep = onStep; s.step = -1;
      s.route = root.querySelector('#route'); s.trail = root.querySelector('#trail'); s.veh = root.querySelector('#veh'); s.range = root.querySelector('#simr');
      if (!s.route || !s.veh || !s.range) return;
      const lens = [...root.querySelectorAll('.segp')].map((x) => x.getTotalLength());
      const sum = lens.reduce((a, b) => a + b, 0);
      s.len = s.route.getTotalLength() || sum;
      s.cum = [0]; lens.reduce((a, l) => { const v = a + l; s.cum.push(v / sum * s.len); return v; }, 0);
      s.range.addEventListener('input', () => { s.playing = false; setIcon(false); set(s.range.value / 1000); });
      set(s.p);
    },
    toggle() {
      if (!s.route) return;
      if (s.playing) { s.playing = false; setIcon(false); return; }
      if (s.p >= 0.999) set(0);
      s.playing = true; s.last = performance.now(); setIcon(true);
      s.raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(s.raf); s.playing = false; },
    reset() { s.p = 0; s.step = -1; },
    get playing() { return s.playing; },
  };
}
