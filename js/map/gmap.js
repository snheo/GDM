// 진짜 구글 지도. 내 키가 저장돼 있고 인터넷이 될 때만 쓰고, 안 되면 화면이 예시 그림으로 대신해요.
// 지도 위에는 "레이어"를 쌓아요: 고른 날의 경로(번호 핀) + 겹쳐 보는 다른 날 + 숙소.
// 지도는 한 번만 만들어 두고 화면을 다시 그릴 때마다 옮겨 붙여요. (새로 만들 때마다 구글 사용 횟수가 늘어요)
import { store } from '../store.js';
import { nav } from '../nav.js';
import { esc } from '../utils.js';

export const LAYER_COLORS = ['#2F6FDE', '#E0912B', '#C0558A', '#7B5AD6', '#D6453D', '#4E9A36', '#8A6D3B'];
export const layerColor = (dayN) => LAYER_COLORS[(dayN - 1) % LAYER_COLORS.length];
const MAIN = '#0B7A75', ACCENT = '#E0A030', DONE = '#7B8A8D', STAY = '#33415C';

export const mapsKey = () => String(store.setting('gmapsKey', '') || '').trim();
let failed = ''; // '' | 'key'(키 문제) | 'net'(불러오기 실패)
export const mapsProblem = () => (failed || (navigator.onLine ? '' : 'net'));
export const canUseGmaps = () => !!mapsKey() && !mapsProblem();
window.addEventListener('online', () => { if (failed === 'net') failed = ''; });

let loading = null;
function load() {
  loading ||= new Promise((resolve, reject) => {
    let timer = 0;
    const fail = (why) => { clearTimeout(timer); failed = why; loading = null; reject(new Error(why)); };
    timer = setTimeout(() => fail('net'), 10000);
    window.__gmapsReady = async () => {
      clearTimeout(timer);
      try {
        const g = window.google.maps;
        resolve({ ...(await g.importLibrary('core')), ...(await g.importLibrary('maps')), ...(await g.importLibrary('marker')) });
      } catch { fail('key'); }
    };
    window.gm_authFailure = () => { failed = 'key'; nav.rerender(); }; // 구글이 키를 거절하면 불러주는 함수
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(mapsKey())}&v=weekly&language=ko&loading=async&callback=__gmapsReady`;
    s.onerror = () => { s.remove(); fail('net'); };
    document.head.appendChild(s);
  });
  return loading;
}

let host = null, map = null, info = null, drawn = [], fitted = '';
const pos = (p) => ({ lat: p.lat, lng: p.lon });

// 화면의 빈 칸(slot)에 지도를 붙이고 레이어를 그려요.
//  opts: { main: [장소], sel, extras: [{ day, label, points }], stays: [숙소], onPick(id), view: 화면이 바뀌었는지 구분하는 글자 }
// 돌려주는 값은 이동 애니메이션이 쓰는 "그림판" (경로가 없으면 null)
export async function showMap(slot, { main = [], sel = null, extras = [], stays = [], onPick, view = '' }) {
  let lib;
  try { lib = await load(); } catch { nav.rerender(); return null; }
  if (!slot.isConnected) return null; // 그새 다른 화면으로 갔어요

  if (!host) { host = document.createElement('div'); host.className = 'gmap-host'; }
  slot.appendChild(host);
  if (!map) {
    const first = main[0] || stays[0] || extras[0]?.points[0];
    map = new lib.Map(host, { center: first ? pos(first) : { lat: 34.05, lng: -118.25 }, zoom: 12, gestureHandling: 'cooperative', mapTypeControl: false, streetViewControl: false });
    info = new lib.InfoWindow();
  }
  drawn.forEach((o) => o.setMap(null)); drawn = []; info.close();

  const bounds = new lib.LatLngBounds();
  const add = (o) => { drawn.push(o); return o; };
  const circle = (color, scale) => ({ path: lib.SymbolPath?.CIRCLE ?? window.google.maps.SymbolPath.CIRCLE, scale, fillColor: color, fillOpacity: 1, strokeColor: '#fff', strokeWeight: 2 });
  const marker = (position, opts) => { bounds.extend(position); return add(new lib.Marker({ map, position, ...opts })); };
  const popup = (m, title, sub) => m.addListener('click', () => { info.setContent(`<div style="color:#222"><b>${esc(title)}</b><br>${esc(sub)}</div>`); info.open({ map, anchor: m }); });
  const line = (path, color, opts = {}) => add(new lib.Polyline({ map, path, strokeColor: color, strokeOpacity: 0.9, strokeWeight: 3, ...opts }));

  // 레이어 1: 겹쳐 보는 다른 날
  for (const l of extras) {
    const color = layerColor(l.day);
    if (l.points.length > 1) line(l.points.map(pos), color, { strokeOpacity: 0.7 });
    l.points.forEach((p) => popup(marker(pos(p), { icon: circle(color, 7), title: p.name, zIndex: 1 }), p.name, l.label));
  }
  // 레이어 2: 숙소
  stays.forEach((s) => popup(marker(pos(s), { icon: circle(STAY, 11), label: { text: '숙', color: '#fff', fontSize: '11px', fontWeight: '700' }, title: s.name, zIndex: 50 }), s.name, s.address || ''));

  // 레이어 3: 고른 날의 경로. 같은 자리의 장소는 핀 하나에 번호를 같이 적어요.
  const path = main.map(pos);
  let trail = null, veh = null;
  if (path.length > 1) {
    line(path, MAIN, { strokeOpacity: 0, icons: [{ icon: { path: 'M 0,-1 0,1', strokeOpacity: 0.55, strokeColor: MAIN, scale: 3 }, offset: '0', repeat: '14px' }] });
    trail = line([path[0]], MAIN, { strokeWeight: 5 });
  }
  const spots = new Map();
  main.forEach((p, i) => {
    const key = `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;
    if (!spots.has(key)) spots.set(key, { at: pos(p), ids: [], nums: [], names: [], done: true });
    const g = spots.get(key);
    g.ids.push(p.id); g.nums.push(i + 1); g.names.push(p.name); g.done = g.done && p.done;
  });
  const base = (g) => (g.ids.includes(sel) ? ACCENT : g.done ? DONE : MAIN);
  const pins = [...spots.values()].map((g) => {
    const m = marker(g.at, { icon: circle(base(g), g.ids.includes(sel) ? 15 : 12), label: { text: g.nums.join('·'), color: '#fff', fontSize: '11px', fontWeight: '700' }, title: g.names.join(', '), zIndex: g.ids.includes(sel) ? 200 : 100 }); // 고른 날의 핀이 항상 맨 위
    m.addListener('click', () => onPick?.(g.ids[(g.ids.indexOf(sel) + 1) % g.ids.length])); // 누를 때마다 같은 자리의 다음 장소
    return { m, g };
  });
  if (path.length > 1) veh = add(new lib.Marker({ map, position: path[0], icon: circle(ACCENT, 8), zIndex: 300, clickable: false, visible: false }));

  // 보는 대상이 바뀐 때만 화면을 맞춰요 (핀을 누를 때마다 지도가 튀지 않게)
  const fitKey = `${view}|${extras.map((l) => l.day)}|${stays.length}|${main.map((p) => p.id)}`;
  if (fitted !== fitKey && !bounds.isEmpty()) {
    fitted = fitKey;
    map.fitBounds(bounds, 40);
    window.google.maps.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 16) map.setZoom(16); });
  }
  if (!veh) return null;

  const k = Math.cos(path[0].lat * Math.PI / 180);
  const lens = path.slice(1).map((b, i) => Math.hypot((b.lng - path[i].lng) * k, b.lat - path[i].lat));
  const total = lens.reduce((a, b) => a + b, 0) || 1;
  return {
    lens,
    place(p) {
      let d = p * total, i = 0;
      while (i < lens.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
      const f = lens[i] ? Math.min(1, d / lens[i]) : 0, a = path[i], b = path[i + 1];
      const at = { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f };
      veh.setPosition(at);
      veh.setVisible(p > 0.001 && p < 0.999); // 출발 전·도착 후에는 핀 번호를 가리지 않게 숨겨요
      trail.setPath([...path.slice(0, i + 1), at]);
    },
    highlight(id) {
      pins.forEach(({ m, g }) => m.setIcon(circle(g.ids.includes(id) ? ACCENT : base(g), g.ids.includes(sel) ? 15 : 12)));
    },
  };
}
