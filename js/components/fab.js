// 화면 오른쪽 아래의 + 버튼. 누르면 화면의 actions.add 가 실행돼요.
import { ic } from '../icons.js';
import { esc } from '../utils.js';

export const fab = (label) => `<button class="fab" data-action="add" aria-label="${esc(label)}" title="${esc(label)}">${ic('plus', 'lg')}</button>`;
