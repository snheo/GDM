// 날짜가 있는 화면(일정·지도·여행 기록)이 쓰는 "지역 드롭다운 + 그 지역의 날짜 바".
// 일정과 지도는 고른 지역(ui.region)을 함께 쓰고, 여행 기록은 따로(ui.jregion) 써요.
import { store } from '../store.js';
import { ui } from '../ui.js';
import { tripPhase } from '../config.js';
import { tripRegions, regionIndex } from '../lib/regions.js';
import { esc, md, dow } from '../utils.js';

// dayN: 지금 보는 날짜(Day 번호)
//  select: 제목줄에 넣는 드롭다운, chips: 날짜 바, dates: 고른 지역의 날짜들, name: 고른 지역 이름(전체면 '')
// 고른 지역이 'all' 이면 "전체": 모든 날짜를 보여줘요.
export function regionDays(trip, dayN, { chipsId, key = 'region' }) {
  const regions = tripRegions(trip, store.all('stays'));
  const grouped = regions.length > 1;
  if (grouped && ui[key] !== 'all') ui[key] = regionIndex(regions, dayN, ui[key]);
  const region = grouped && ui[key] !== 'all' ? regions[ui[key]] : null;
  const dates = region ? region.days : trip.days;
  const isMove = (d) => regions.filter((r) => r.days.includes(d)).length > 1;

  const option = (value, label) => `<option value="${value}" ${value === ui[key] ? 'selected' : ''}>${esc(label)}</option>`;
  const select = grouped ? `<span class="sel"><select data-change="region" aria-label="지역">${option('all', '전체')}${regions.map((r, i) => option(i, r.name)).join('')}</select></span>` : '';
  const chips = `<div class="chips" id="${chipsId}" role="tablist" aria-label="날짜">${dates.map((d) =>
    `<button class="chip num" data-action="day" data-n="${d.n}" aria-current="${d.n === dayN}">${md(d.date)}(${dow(d.date)})${isMove(d) ? '<small>이동</small>' : ''}</button>`).join('')}</div>`;
  return { select, chips, dates, name: region ? region.name : '' };
}

// 드롭다운에서 지역을 바꿨을 때 보여줄 Day 번호를 돌려줘요.
// 보던 날짜가 그 지역에도 있거나 "전체"면 그대로, 아니면 오늘(여행 중) 또는 그 지역 첫날이에요.
export function pickRegion(value, dayN, key = 'region') {
  if (value === 'all') { ui[key] = 'all'; return dayN; }
  const trip = store.trip(), index = Number(value), r = tripRegions(trip, store.all('stays'))[index];
  ui[key] = index;
  if (r.days.some((d) => d.n === dayN)) return dayN;
  const today = tripPhase(trip).dayNo;
  return (r.days.find((d) => d.n === today) || r.days[0]).n;
}
