// 주소(#/timeline 같은 해시)를 보고 알맞은 화면을 그려주는 "길잡이" 파일.
import { SCREENS } from './screens/index.js';
import { delegate } from './ui.js';
import { nav } from './nav.js';
import { esc } from './utils.js';
import { store } from './store.js';
import { extraOpen, filmOn, reelOpen } from './lib/extra.js';
import { renderTabbar } from './components/tabbar.js';
import { renderSide } from './components/side.js';

let current = null; // 지금 보여주는 화면 객체
let lastId = null;
let token = 0;      // 느린 화면이 늦게 도착해 덮어쓰는 일을 막는 번호표

const routeId = () => {
  const id = location.hash.replace(/^#\/?/, '');
  const hidden = (id === 'extra' && !extraOpen()) || (id === 'film' && !filmOn()) || (id === 'reel' && !reelOpen());
  const known = SCREENS[id] && !hidden ? id : 'home'; // 아직 때가 아니거나 꺼 둔 메뉴는 주소로도 못 들어가요
  // 여행 데이터가 아직 없으면 (가져오기·계획 입력 화면만 빼고) 처음 화면을 보여줘요
  if (!store.trip() && !['sync', 'welcome', 'plan'].includes(known)) return 'welcome';
  return known;
};

export async function render() {
  const my = ++token;
  const id = routeId();
  const screen = SCREENS[id];
  const el = document.getElementById('screen');
  const keep = lastId === id ? el.scrollTop : 0; // 같은 화면을 다시 그릴 땐 스크롤 위치 유지

  if (lastId !== id) nav.prev = lastId; // 뒤로가기 버튼이 어디로 갈지 정할 때 써요
  current?.unmount?.();
  let html;
  try { html = await screen.render(); }
  catch (err) { console.error(err); html = `<div class="card">화면을 그리다 문제가 생겼어요.<br><span class="small muted">${esc(err.message)}</span></div>`; }
  if (my !== token) return;

  current = screen; lastId = id;
  el.innerHTML = html;
  el.scrollTop = keep;
  screen.mount?.(el);
  renderTabbar(id);
  renderSide(id);
}

export function start() {
  nav.rerender = render;
  nav.go = (id) => { if (routeId() === id && location.hash === '#/' + id) render(); else location.hash = '#/' + id; };
  window.addEventListener('hashchange', render);
  delegate(document.getElementById('screen'), () => current || {});
  render();
}
