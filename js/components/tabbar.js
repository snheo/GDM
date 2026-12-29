// 아래쪽 탭바. 아이콘만 보여주고, 칸 구성은 설정에서 바꿔요. (lib/tabs.js)
import { ic } from '../icons.js';
import { shownTabs, menuItem } from '../lib/tabs.js';

export function renderTabbar(screenId) {
  const tabs = [...shownTabs().map(menuItem), ['more', '더보기', 'grid']];
  const inBar = (id) => tabs.some(([t]) => t === id);
  // 일정 요약은 일정에서 들어가니, 하단에 없으면 일정 칸에 불을 켜요
  const active = inBar(screenId) ? screenId : screenId === 'summary' && inBar('timeline') ? 'timeline' : 'more';
  document.getElementById('tabbar').innerHTML = tabs
    .map(([id, label, icon]) => `<button data-go="${id}" aria-label="${label}" title="${label}" aria-current="${id === active}">${ic(icon)}</button>`)
    .join('');
}
