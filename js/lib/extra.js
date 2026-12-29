// 정해 둔 시각부터 나타나는 메뉴. 이름·시각·그림·내용은 코드에 없고, 데이터(설정 'extra')에 있어요.
import { store } from '../store.js';
import { getNow } from '../config.js';

// 설정의 관리자 화면에서 고르는 값: 'auto'(정해 둔 시각부터) | 'on'(지금 켜기) | 'off'(끄기). 이 기기에만 저장해요.
const MODE_KEY = 'extraMode';
export function extraMode() {
  try { const m = localStorage.getItem(MODE_KEY); if (m === 'on' || m === 'off') return m; } catch { /* 저장소를 못 쓰는 환경 */ }
  return 'auto';
}
export function setExtraMode(mode) {
  try { localStorage.setItem(MODE_KEY, mode); } catch { /* 무시 */ }
}

// 때가 되기 전에 미리 열어 볼 때 (설정 화면의 제목을 다섯 번 누르면 켜져요). 그 화면을 벗어나면 꺼져요.
let early = false;
export const openEarly = () => { early = true; };
window.addEventListener('hashchange', () => { if (location.hash !== '#/extra') early = false; });
export const extraView = () => extraOpen() || (early && store.setting('extra')) || null; // 화면을 열 수 있을 때의 내용

export function extraOpen() {
  const x = store.setting('extra'), mode = extraMode();
  if (!x?.at || mode === 'off') return null;
  if (mode === 'on') return x;
  const now = getNow();
  return `${now.date}T${now.time}` >= x.at ? x : null;
}
