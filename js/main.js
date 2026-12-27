// 앱이 시작되는 곳. index.html 이 이 파일을 제일 먼저 불러와요.
import { store } from './store.js';
import { start } from './router.js';
import { initSheet } from './ui.js';
import { initUiState, isOutdated } from './lib/uistate.js';
import { nav } from './nav.js';
import { showSplash } from './components/splash.js';
import { getNow } from './config.js';
import { extraOpen } from './lib/extra.js';
import { renderTabbar } from './components/tabbar.js';

function applyTheme() {
  try { const t = localStorage.getItem('theme'); if (t) document.documentElement.dataset.theme = t; } catch { /* 저장소를 못 쓰는 환경 */ }
}

// 데스크톱 폰 프레임 안의 시계 (폰에서는 숨겨져요)
function tickClock() { const el = document.getElementById('clock'); if (el) el.textContent = getNow().time; }

// 오프라인에서도 열리도록 서비스 워커 등록. https(배포본)에서만 켜요. 내 PC(http://localhost)에서는 안 켜서 수정이 바로 보여요.
function registerOffline() {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('./sw.js').catch((e) => console.warn('오프라인 설정 실패', e));
  }
}

async function boot() {
  applyTheme();
  tickClock(); setInterval(tickClock, 30000);
  initSheet();

  // [data-go="화면이름"] 이 붙은 버튼은 어디서든 그 화면으로 이동해요.
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-go]');
    if (el) nav.go(el.dataset.go);
  });

  try {
    await store.init(); // IndexedDB 열기 (내 PC 에서는 처음에 내 여행 데이터가 채워져요)
  } catch (err) {
    console.error(err);
    document.getElementById('screen').innerHTML =
      `<div class="card" style="margin-top:16px"><b>저장소를 열 수 없어요.</b><div class="small muted" style="margin-top:6px">시크릿 모드이거나 브라우저가 저장을 막고 있을 수 있어요.<br>${err.message}</div></div>`;
    return;
  }
  initUiState();
  showSplash();
  start();

  // 앱을 켜 둔 채로 때가 되면 하단 메뉴를 바로 바꿔요. (쓰던 글이 지워지지 않게 화면은 홈과 더보기만 다시 그려요)
  let extraShown = !!extraOpen();
  const watchExtra = () => {
    if (!!extraOpen() === extraShown) return;
    extraShown = !extraShown;
    const here = location.hash.replace(/^#\/?/, '') || 'home';
    if (here === 'more' || here === 'home') nav.rerender(); else renderTabbar(here);
  };
  setInterval(watchExtra, 15000);
  document.addEventListener('visibilitychange', watchExtra);
  registerOffline();

  // 폰은 앱을 내려놓아도 화면이 남아 있다가 그대로 다시 열려요.
  // 그 사이 날짜가 바뀌었거나 옮겨 간 지역에 도착할 시각이 지났으면 지금에 맞춰요.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !isOutdated() || !store.trip()) return;
    initUiState();
    nav.rerender();
  });
}

boot();
