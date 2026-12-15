// 화면 위쪽 제목줄 (뒤로가기 버튼 + 제목 + 오른쪽 버튼)
import { ic } from '../icons.js';

export const header = (title, { back = 'home', right = '' } = {}) =>
  `<header class="hd">${back ? `<button class="back" data-go="${back}" aria-label="뒤로">${ic('back')}</button>` : ''}<h2>${title}</h2>${right}</header>`;
