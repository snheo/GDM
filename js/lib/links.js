// 길 안내 링크 (구글맵 앱/웹으로 넘겨요)
import { ic } from '../icons.js';

export const googleLink = (q) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}&travelmode=transit`;

// 길 안내가 아니라 그 장소를 지도에서 보여줘요
export const placeLink = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export const navButtons = (q) => q
  ? `<a class="btn sm" href="${googleLink(q)}" target="_blank" rel="noopener">${ic('nav', 'sm')}길찾기</a>`
  : `<span class="tiny muted">장소 검색어를 넣으면 길 안내가 열려요</span>`;
