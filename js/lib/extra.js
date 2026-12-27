// 정해 둔 시각부터 나타나는 메뉴. 이름·시각·그림·내용은 코드에 없고, 데이터(설정 'extra')에 있어요.
import { store } from '../store.js';
import { getNow } from '../config.js';

// 때가 되기 전에 내용을 미리 적을 때 (설정 화면의 제목을 다섯 번 누르면 켜져요). 그 화면을 벗어나면 꺼져요.
let early = false;
export const openEarly = () => { early = true; };
window.addEventListener('hashchange', () => { if (location.hash !== '#/extra') early = false; });
export const extraView = () => extraOpen() || (early && store.setting('extra')) || null; // 화면을 열 수 있을 때의 내용

export function extraOpen() {
  const x = store.setting('extra');
  if (!x?.at) return null;
  const now = getNow();
  return `${now.date}T${now.time}` >= x.at ? x : null;
}
