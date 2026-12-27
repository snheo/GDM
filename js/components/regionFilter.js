// 목록 화면(지출·교통·보관함·체크리스트·날씨)의 지역 드롭다운. 기본은 "전체"이고, 화면마다 따로 기억해요.
import { store } from '../store.js';
import { ui } from '../ui.js';
import { tripRegions } from '../lib/regions.js';
import { esc } from '../utils.js';

// select: 제목줄에 넣는 드롭다운, name: 고른 지역 이름(전체면 ''), hasDate: 그 날짜가 고른 지역인지
// 드롭다운을 바꾸면 화면의 changes.area 가 불려요.
export function regionFilter(screen) {
  const regions = tripRegions(store.trip(), store.all('stays'));
  const picked = regions.length > 1 ? regions.find((r) => r.name === ui.filter[screen]) : null;
  const name = picked?.name || '';
  const option = (value, label) => `<option value="${esc(value)}" ${value === name ? 'selected' : ''}>${esc(label)}</option>`;
  const select = regions.length > 1 ? `<span class="sel"><select data-change="area" aria-label="지역">${option('', '전체')}${regions.map((r) => option(r.name, r.name)).join('')}</select></span>` : '';
  const dates = new Set(picked?.days.map((d) => d.date));
  return { regions, name, select, hasDate: (date) => !picked || dates.has(date) };
}
