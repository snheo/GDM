// 더보기: 하단 메뉴바에 없는 기능으로 가는 메뉴 + 설정
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { menuList, shownTabs, extraItem } from '../lib/tabs.js';
import { reelName, reelOpen } from '../lib/extra.js';

export default {
  id: 'more', tab: 'more',
  async render() {
    const bar = shownTabs(), extra = extraItem(); // 때가 된 메뉴는 하단에 있어도 여기 맨 위에 보여요
    const menu = [...(extra ? [extra] : []), ...menuList().filter(([id]) => !bar.includes(id)), ...(reelOpen() ? [['reel', reelName(), 'play', '이 기기에만 있는 화면']] : []), ['settings', '설정', 'gear', '하단 메뉴바 바꾸기']];
    return `${header('더보기')}<div class="stack">${menu.map(([id, title, icon, desc]) =>
      `<button class="card row" data-go="${id}"><span class="ibox">${ic(icon)}</span><div class="grow"><b>${title}</b><div class="tiny muted">${desc}</div></div>${ic('chev')}</button>`).join('')}</div>`;
  },
};
