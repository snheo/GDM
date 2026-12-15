// 아래쪽 탭바 (홈 / 일정 / 지도 / 보관함 / 더보기)
import { ic } from '../icons.js';

const TABS = [
  ['home', '홈', 'home'],
  ['timeline', '일정', 'cal'],
  ['map', '지도', 'map'],
  ['vault', '보관함', 'folder'],
  ['more', '더보기', 'grid'],
];

export function renderTabbar(active) {
  document.getElementById('tabbar').innerHTML = TABS
    .map(([id, label, icon]) => `<button data-go="${id}" aria-current="${id === active}">${ic(icon)}${label}</button>`)
    .join('');
}
