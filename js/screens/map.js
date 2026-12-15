// 지도 화면: 하루 경로를 지도에 그리고, 시뮬레이션(이동 애니메이션)을 재생해요.
// 애니메이션 코드는 map/simulation.js 에 있고, 일정 타임라인(지도 연동)도 같은 것을 써요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { mapPoints, dayInfo } from '../lib/plans.js';
import { mapSVG } from '../map/mapview.js';
import { createSimulator, simControls } from '../map/simulation.js';
import { navButtons } from '../lib/links.js';
import { header } from '../components/header.js';
import { ui, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md } from '../utils.js';

const sim = createSimulator();
let pts = [];

export default {
  id: 'map', tab: 'map',

  async render() {
    const trip = store.trip(), info = dayInfo(ui.day);
    pts = mapPoints(ui.day).map((p) => ({ id: p.id, name: p.name, x: p.x, y: p.y, done: p.done, q: p.q, memo: p.memo }));
    const chips = `<div class="chips">${trip.days.map((x) => `<button class="chip num" data-action="day" data-n="${x.n}" aria-current="${x.n === ui.day}">Day ${x.n} · ${esc(x.city)}</button>`).join('')}</div>`;
    if (pts.length < 2) {
      return `${header('지도', { back: null })}<div class="stack">${chips}<div class="card flat" style="text-align:center;padding:26px 14px"><b>지도에 그릴 장소가 부족해요</b><div class="small muted" style="margin-top:4px">${esc(info.title)}에 위치가 있는 장소가 2곳 이상 필요해요.</div></div></div>`;
    }
    const sel = pts.find((p) => p.id === ui.sel) || pts[0];
    return `${header('지도', { back: null })}<div class="stack">
      ${chips}
      <div class="mapbox">${mapSVG(pts, { aspect: 0.92, sel: sel.id, sim: true, pad: 52 })}
        <span class="maptag">대략 위치 · 예시 지도</span></div>
      ${simControls()}
      <div class="card"><div class="tiny muted">선택한 장소 · ${md(info.date)}</div><b style="font-size:15px">${esc(sel.name)}</b><div class="tiny muted">${esc(sel.memo || '')}</div>
        <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${navButtons(sel.q)}</div>
        <div class="tiny muted" style="margin-top:8px">길 안내는 구글맵·네이버지도로 넘어가요. 지도 그림은 예시이고, 실제 지도 연결은 이후 단계예요.</div></div>
    </div>`;
  },

  mount(el) { if (pts.length > 1) sim.init(el, pts); },
  unmount() { sim.stop(); },

  actions: {
    day(el) { ui.day = Number(el.dataset.n); ui.sel = null; sim.reset(); nav.rerender(); },
    'pick-marker'(el) { ui.sel = el.dataset.id; nav.rerender(); },
    play() { sim.toggle(); },
  },
};
