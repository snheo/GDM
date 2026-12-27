// 정해 둔 시각부터 나타나는 메뉴. 이름·시각·그림·내용은 코드에 없고, 데이터(설정 'extra')에 있어요.
import { store } from '../store.js';
import { getNow } from '../config.js';

export function extraOpen() {
  const x = store.setting('extra');
  if (!x?.at) return null;
  const now = getNow();
  return `${now.date}T${now.time}` >= x.at ? x : null;
}
