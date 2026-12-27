// 지도 화면: 하루 경로를 지도에 그리고, 시뮬레이션(이동 애니메이션)을 재생해요.
// 구글 지도 키가 있으면 구글 지도 위에 레이어(다른 날, 숙소)를 겹쳐 볼 수 있고, 없으면 예시 그림이에요.
// 애니메이션 코드는 map/simulation.js 에 있고, 일정 타임라인(지도 연동)도 같은 것을 써요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { mapPoints, dayInfo } from '../lib/plans.js';
import { mapSVG } from '../map/mapview.js';
import { canUseGmaps, showMap, layerColor } from '../map/gmap.js';
import { createSimulator, simControls } from '../map/simulation.js';
import { mapKeyNote } from '../components/mapKey.js';
import { navButtons } from '../lib/links.js';
import { keepChipPosition } from '../lib/chipbar.js';
import { regionDays, pickRegion } from '../components/regionDays.js';
import { header } from '../components/header.js';
import { ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md } from '../utils.js';

const sim = createSimulator();
let pts = [];

// 겹쳐 볼 수 있는 날: 고른 지역의 다른 날들 ("전체"거나 지역 정보가 없으면 모든 날)
const otherDays = (dates) => dates.filter((d) => d.n !== ui.day && mapPoints(d.n).some((p) => p.lat != null));
let dates = [], city = ''; // 고른 지역의 날짜들과 이름 ("전체"면 이름은 '')

// 제목과 지역 드롭다운 사이의 링크. 구글 지도 앱이 있으면 앱으로 열려요. 링크가 없으면 넣는 곳(설정)으로.
const linkButton = (trip) => trip.mapLink
  ? `<a class="hbtn" href="${esc(trip.mapLink)}" target="_blank" rel="noopener" aria-label="구글 지도 링크 열기" title="구글 지도 링크 열기">${ic('link')}</a>`
  : `<button class="hbtn" data-go="settings" aria-label="지도 링크 넣기" title="설정에서 지도 링크 넣기">${ic('link')}</button>`;

export default {
  id: 'map', tab: 'map',

  async render() {
    const trip = store.trip(), info = dayInfo(ui.day);
    pts = mapPoints(ui.day);
    const region = regionDays(trip, ui.day, { chipsId: 'map-days' });
    const head = header('지도', { right: `${linkButton(trip)}${region.select}` }), chips = region.chips;
    dates = region.dates; city = region.name;
    if (pts.length < 2) {
      return `${head}<div class="stack">${chips}<div class="card flat" style="text-align:center;padding:26px 14px"><b>지도에 그릴 장소가 부족해요</b><div class="small muted" style="margin-top:4px">${esc(info.title)}에 위치가 있는 장소가 2곳 이상 필요해요.</div></div></div>`;
    }
    const sel = pts.find((p) => p.id === ui.sel) || pts[0];
    const google = canUseGmaps() && pts.every((p) => p.lat != null);
    const layers = google ? `<div><div class="tiny muted" style="margin:0 2px 6px">레이어 겹쳐 보기</div><div class="chips" id="map-layers">
        <button class="chip" data-action="layer-stays" aria-pressed="${ui.stayLayer}">숙소</button>
        ${otherDays(dates).map((d) =>`<button class="chip num" data-action="layer" data-n="${d.n}" aria-pressed="${ui.layers.includes(d.n)}"><i class="ldot" style="background:${layerColor(d.n)}"></i>${md(d.date)}</button>`).join('')}</div></div>` : '';
    return `${head}<div class="stack">
      ${chips}
      ${google ? '<div class="mapbox gmap" data-gmap></div>'
        : `<div class="mapbox">${mapSVG(pts, { aspect: 0.92, sel: sel.id, sim: true, pad: 52 })}<span class="maptag">대략 위치 · 예시 지도</span></div>`}
      ${layers}
      ${simControls()}
      <div class="card"><div class="tiny muted">선택한 장소 · ${md(info.date)}</div><b style="font-size:15px">${esc(sel.name)}</b><div class="tiny muted">${esc(sel.memo || '')}</div>
        <div class="row" style="gap:8px;margin-top:10px;flex-wrap:wrap">${navButtons(sel.q)}</div></div>
      ${mapKeyNote()}
    </div>`;
  },

  mount(el) {
    keepChipPosition(el.querySelector('#map-days'), `map-days-${ui.region ?? 'all'}`);
    keepChipPosition(el.querySelector('#map-layers'), 'map-layers');
    if (pts.length < 2) return;
    const slot = el.querySelector('[data-gmap]');
    if (!slot) { sim.init(el, pts); return; }
    const shown = pts;
    showMap(slot, {
      view: `map-${ui.day}`,
      main: shown,
      sel: (shown.find((p) => p.id === ui.sel) || shown[0]).id,
      extras: otherDays(dates).filter((d) => ui.layers.includes(d.n))
        .map((d) => ({ day: d.n, label: `Day ${d.n} · ${md(d.date)}`, points: mapPoints(d.n).filter((p) => p.lat != null) })),
      stays: ui.stayLayer ? store.all('stays').filter((s) => s.lat != null && (!city || s.city === city)) : [], // 고른 지역의 숙소만 ("전체"면 모두)
      onPick: (id) => { ui.sel = id; nav.rerender(); },
    }).then((surface) => { if (surface && slot.isConnected) sim.init(el, shown, { surface }); });
  },
  unmount() { sim.stop(); },

  changes: {
    region(el) {
      const n = pickRegion(el.value, ui.day);
      if (n !== ui.day) { ui.day = n; ui.sel = null; sim.reset(); }
      nav.rerender();
    },
  },

  actions: {
    day(el) { ui.day = Number(el.dataset.n); ui.sel = null; sim.reset(); nav.rerender(); },
    layer(el) {
      const n = Number(el.dataset.n);
      ui.layers = ui.layers.includes(n) ? ui.layers.filter((x) => x !== n) : [...ui.layers, n];
      nav.rerender();
    },
    'layer-stays'() { ui.stayLayer = !ui.stayLayer; nav.rerender(); },
    'pick-marker'(el) { ui.sel = el.dataset.id; nav.rerender(); },
    play() { sim.toggle(); },
  },
};
