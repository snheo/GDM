// 길 안내 링크 (구글맵, 네이버지도 앱/웹으로 넘겨요)
import { ic } from '../icons.js';

export const googleLink = (q) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(q)}&travelmode=transit`;
export const naverLink = (q) => `https://map.naver.com/p/search/${encodeURIComponent(q)}`;

export const navButtons = (q) => q
  ? `<a class="btn sm line" href="${googleLink(q)}" target="_blank" rel="noopener">${ic('nav', 'sm')}구글맵</a><a class="btn sm" href="${naverLink(q)}" target="_blank" rel="noopener">${ic('nav', 'sm')}네이버지도</a>`
  : `<span class="tiny muted">장소 검색어를 넣으면 길 안내가 열려요</span>`;
