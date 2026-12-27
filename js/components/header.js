// 화면 위쪽 제목줄 (뒤로가기 버튼 + 제목 + 오른쪽 버튼)
// 하단 메뉴바에 있는 화면과 더보기에는 뒤로가기가 없어요.
import { ic } from '../icons.js';
import { shownTabs } from '../lib/tabs.js';

export const header = (title, { right = '', back = 'home' } = {}) => {
  const here = location.hash.replace(/^#\/?/, '') || 'home';
  const top = here === 'more' || shownTabs().includes(here);
  return `<header class="hd">${top ? '' : `<button class="back" data-go="${back}" aria-label="뒤로">${ic('back')}</button>`}<h2>${title}</h2>${right}</header>`;
};
