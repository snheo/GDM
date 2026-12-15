// 화면 시작 상태를 오늘 날짜 기준으로 맞춰요: 여행 중이면 그날, 아니면 첫날.
// 앱을 켤 때와, 파일을 가져온 직후에 불러요.
import { store } from '../store.js';
import { ui } from '../ui.js';
import { getNow, tripPhase } from '../config.js';

export function initUiState() {
  const trip = store.trip();
  if (!trip) return;
  const phase = tripPhase(trip);
  ui.day = phase.dayNo || 1;
  const today = getNow().date;
  ui.jdate = trip.days.some((d) => d.date === today) ? today : trip.days[0].date;
}
