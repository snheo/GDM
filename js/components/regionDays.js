// 일정·지도 탭이 같이 쓰는 "지역 드롭다운 + 그 지역의 날짜 바".
// 고른 지역(ui.region)과 날짜(ui.day)를 두 탭이 함께 써서, 한쪽에서 고르면 다른 쪽도 같아요.
import { store } from '../store.js';
import { ui } from '../ui.js';
import { tripPhase } from '../config.js';
import { tripRegions, regionIndex } from '../lib/regions.js';
import { esc, md, dow } from '../utils.js';

// dayN: 지금 보는 날짜(Day 번호)
//  select: 제목줄에 넣는 드롭다운, chips: 날짜 바, dates: 고른 지역의 날짜들
export function regionDays(trip, dayN, { chipsId }) {
  const regions = tripRegions(trip, store.all('stays'));
  const grouped = regions.length > 1;
  if (grouped) ui.region = regionIndex(regions, dayN, ui.region);
  const dates = grouped ? regions[ui.region].days : trip.days;
  const isMove = (d) => regions.filter((r) => r.days.includes(d)).length > 1;

  const select = grouped ? `<span class="sel"><select data-change="region" aria-label="지역">${regions.map((r, i) =>
    `<option value="${i}" ${i === ui.region ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</select></span>` : '';
  const chips = `<div class="chips" id="${chipsId}" role="tablist" aria-label="날짜">${dates.map((d) =>
    `<button class="chip num" data-action="day" data-n="${d.n}" aria-current="${d.n === dayN}">${md(d.date)}(${dow(d.date)})${isMove(d) ? '<small>이동</small>' : ''}</button>`).join('')}</div>`;
  return { select, chips, dates, name: grouped ? regions[ui.region].name : '' };
}

// 드롭다운에서 지역을 바꿨을 때: 보던 날짜가 그 지역에도 있으면 그대로, 아니면 오늘(여행 중) 또는 그 지역 첫날로.
// 날짜가 바뀌었으면 true 를 돌려줘요.
export function pickRegion(index) {
  const trip = store.trip(), r = tripRegions(trip, store.all('stays'))[index];
  ui.region = index;
  if (r.days.some((d) => d.n === ui.day)) return false;
  const today = tripPhase(trip).dayNo;
  ui.day = (r.days.find((d) => d.n === today) || r.days[0]).n;
  ui.sel = null;
  return true;
}
