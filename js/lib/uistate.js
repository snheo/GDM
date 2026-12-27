// 화면 시작 상태를 오늘 날짜 기준으로 맞춰요: 여행 중이면 그날, 아니면 첫날.
// 앱을 켤 때, 파일을 가져온 직후, 그리고 날짜나 지역이 바뀔 만큼 지난 뒤 앱을 다시 열었을 때 불러요.
import { store } from '../store.js';
import { ui } from '../ui.js';
import { getNow, tripPhase } from '../config.js';
import { tripRegions, regionIndexAt } from './regions.js';

let seen = ''; // 마지막으로 화면을 맞춘 "날짜 + 그 시각의 지역"

// 옮겨 가는 날이면 지금 시각에 있는 지역 번호, 아니면 null
function regionNow(trip) {
  const { date, time } = getNow(), stays = store.all('stays');
  return regionIndexAt(tripRegions(trip, stays), date, time, store.all('transports'), stays);
}
const nowKey = () => `${getNow().date}|${store.trip() ? regionNow(store.trip()) : ''}`;

export const isOutdated = () => nowKey() !== seen;

export function initUiState() {
  seen = nowKey();
  const trip = store.trip();
  if (!trip) return;
  const today = getNow().date;
  const phase = tripPhase(trip);
  ui.day = phase.dayNo || 1;
  ui.region = regionNow(trip); // null 이면 일정 화면이 날짜에 맞춰 정해요
  ui.jregion = ui.region;
  ui.jdate = trip.days.some((d) => d.date === today) ? today : trip.days[0].date;
}
