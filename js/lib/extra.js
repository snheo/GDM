// 정해 둔 시각부터 나타나는 메뉴. 이름·시각·그림·내용은 코드에 없고, 데이터(설정 'extra')에 있어요.
import { store } from '../store.js';
import { getNow } from '../config.js';

// 설정의 관리자 창에서 고르는 값: 'auto'(정해 둔 시각부터) | 'on'(지금 켜기) | 'off'(끄기). 이 기기에만 저장해요.
const MODE_KEY = 'extraMode';
export function extraMode() {
  try { const m = localStorage.getItem(MODE_KEY); if (m === 'on' || m === 'off') return m; } catch { /* 저장소를 못 쓰는 환경 */ }
  return 'auto';
}
export function setExtraMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* 무시 */ }
}

export function extraOpen() {
  const x = store.setting('extra'), mode = extraMode();
  if (!x?.at || mode === 'off') return null;
  if (mode === 'on') return x;
  const now = getNow();
  return `${now.date}T${now.time}` >= x.at ? x : null;
}

// 여행 영상 만들기 메뉴: 관리자 창에서 켠 기기에서만 보여요.
const FILM_KEY = 'filmOn';
export function filmOn() {
  try { return localStorage.getItem(FILM_KEY) === 'on'; } catch { return false; }
}
export function setFilmOn(on) {
  try { localStorage.setItem(FILM_KEY, on ? 'on' : 'off'); } catch { /* 무시 */ }
}

// 나만 보는 화면: 데이터(설정 'reel')가 있는 기기에서, 관리자 창에서 켠 동안만 메뉴에 나와요. 앱을 다시 켜면 꺼져요.
let shown = false;
export const reelName = () => store.setting('reel')?.name || '';
export const setReelOn = (on) => { shown = on; };
export const reelOpen = () => shown && !!reelName();
