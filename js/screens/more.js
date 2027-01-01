// 더보기: 하단 메뉴바에 없는 기능으로 가는 메뉴 + 설정
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { menuList, shownTabs, extraItem } from '../lib/tabs.js';
import { reelName, reelOpen } from '../lib/extra.js';

// 메뉴가 나오는 순서. 여기에 없는 것(하단 메뉴바에서 뺀 홈·일정 등)은 맨 위에 와요
const ORDER = ['summary', 'mission', 'outfit', 'map', 'recs', 'vault', 'transport', 'stay', 'weather', 'checklist', 'extra', 'film', 'reel', 'settings'];
const IN_SETTINGS = ['plan', 'sync']; // 설정 화면 안에 있어요

export default {
  id: 'more', tab: 'more',
  async render() {
    const bar = shownTabs(), extra = extraItem();
    const menu = [
      ...menuList().filter(([id]) => !bar.includes(id) && !IN_SETTINGS.includes(id)),
      ...(extra ? [extra] : []), // 때가 된 메뉴는 하단에 있어도 여기에 보여요
      ...(reelOpen() ? [['reel', reelName(), 'play', '이 기기에만 있는 화면']] : []),
      ['settings', '설정', 'gear', '하단 메뉴바, 여행 계획 입력, 데이터 관리'],
    ].sort((a, b) => ORDER.indexOf(a[0]) - ORDER.indexOf(b[0]));
    return `${header('더보기')}<div class="stack">${menu.map(([id, title, icon, desc]) =>
      `<button class="card row" data-go="${id}"><span class="ibox">${ic(icon)}</span><div class="grow"><b>${title}</b><div class="tiny muted">${desc}</div></div>${ic('chev')}</button>`).join('')}</div>`;
  },
};
