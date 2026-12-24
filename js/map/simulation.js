// 이동 시뮬레이션(애니메이션) 공용 모듈. 지도 화면과 일정 타임라인(지도 연동)이 같이 써요.
//  - 지도 위의 경로를 따라 점이 이동하고, 지나온 길은 진한 선으로 채워져요.
//  - 재생/정지 버튼, 진행도 막대(끌어서 이동), 지금 어느 구간인지 안내 글이 있어요.
//  - 장소를 하나 지날 때마다 onStep(장소) 가 호출돼요. (타임라인은 이걸로 해당 카드를 강조해요)
// 지도 종류에 따라 "그림판(surface)"만 달라요: { lens: 구간 길이들, place(0~1), highlight(장소 id) }
//  - 예시 그림: 아래 svgSurface (화면 안의 #route #trail #veh .segp 를 써요)
//  - 구글 지도: map/gmap.js 의 showMap 이 돌려줘요
// 컨트롤 부분 HTML 은 simControls() 가 만들어 줘요. (#playbtn #simr #simt #siminfo)
import { ic } from '../icons.js';

const SECONDS = 10; // 전체 경로를 이동하는 데 걸리는 시간

export const simControls = () => `<div class="card"><div class="sim"><button class="btn sm" id="playbtn" data-action="play" aria-label="재생 또는 정지">${ic('play', 'sm fill')}</button>
  <input type="range" id="simr" min="0" max="1000" value="0" aria-label="이동 시뮬레이션 진행도"><span class="tiny num muted" id="simt">0%</span></div>
  <div class="small" id="siminfo" style="margin-top:8px"></div></div>`;

function svgSurface(root) {
  const route = root.querySelector('#route'), trail = root.querySelector('#trail'), veh = root.querySelector('#veh');
  if (!route || !veh) return null;
  const lens = [...root.querySelectorAll('.segp')].map((x) => x.getTotalLength());
  const len = route.getTotalLength() || lens.reduce((a, b) => a + b, 0);
  return {
    lens,
    place(p) {
      const pt = route.getPointAtLength(p * len);
      veh.setAttribute('transform', `translate(${pt.x.toFixed(1)},${pt.y.toFixed(1)})`);
      trail.style.strokeDasharray = `${p * len} ${len + 10}`;
    },
    // 지나가고 있는 장소의 핀만 강조색으로 바꿔요 (원래 색은 처음에 기억해 둬요)
    highlight(id) {
      root.querySelectorAll('.mk').forEach((g) => {
        const c = g.querySelector('circle');
        if (!c.dataset.fill0) c.dataset.fill0 = c.getAttribute('fill');
        c.setAttribute('fill', g.dataset.id === id ? 'var(--accent)' : c.dataset.fill0);
      });
    },
  };
}

export function createSimulator() {
  const s = { p: 0, playing: false, raf: 0, last: 0, cum: [], pts: [], root: null, step: -1, onStep: null, surface: null, range: null };

  const setIcon = (playing) => { const b = s.root?.querySelector('#playbtn'); if (b) b.innerHTML = ic(playing ? 'pause' : 'play', 'sm fill'); };

  function set(p) {
    s.p = p;
    s.surface.place(p);
    s.range.value = Math.round(p * 1000);
    let i = 0; s.cum.forEach((c, n) => { if (c <= p + 1e-6) i = n; });
    const last = s.pts.length - 1, nx = s.pts[Math.min(i + 1, last)];
    s.root.querySelector('#siminfo').textContent = p >= 0.999 ? `${s.pts[last].name} 도착` : `${s.pts[i].name} → ${nx.name} 이동 중`;
    s.root.querySelector('#simt').textContent = `${Math.round(p * 100)}%`;
    const cur = p >= 0.999 ? last : i;
    s.surface.highlight(s.pts[cur].id);
    if (cur !== s.step) { s.step = cur; s.onStep?.(s.pts[cur], cur); }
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
    init(root, pts, { onStep, surface = svgSurface(root) } = {}) {
      s.root = root; s.pts = pts; s.onStep = onStep; s.step = -1; s.surface = surface;
      s.range = root.querySelector('#simr');
      if (!surface || !s.range) { s.surface = null; return; }
      const sum = surface.lens.reduce((a, b) => a + b, 0) || 1;
      let acc = 0;
      s.cum = [0, ...surface.lens.map((l) => (acc += l) / sum)];
      s.range.addEventListener('input', () => { s.playing = false; setIcon(false); set(s.range.value / 1000); });
      set(s.p);
    },
    toggle() {
      if (!s.surface) return;
      if (s.playing) { s.playing = false; setIcon(false); return; }
      if (s.p >= 0.999) set(0);
      s.playing = true; s.last = performance.now(); setIcon(true);
      s.raf = requestAnimationFrame(loop);
    },
    stop() { cancelAnimationFrame(s.raf); s.playing = false; s.surface = null; },
    reset() { s.p = 0; s.step = -1; },
    get playing() { return s.playing; },
  };
}
