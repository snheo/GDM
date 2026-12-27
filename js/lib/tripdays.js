// 여행 기간(시작일~종료일)과 날짜 목록을 맞춰요.
import { addDays } from '../utils.js';

export const MAX_DAYS = 60;
export const dayCount = (start, end) => Math.round((Date.parse(end) - Date.parse(start)) / 86400000) + 1;

// Day 번호는 그대로 두고 날짜만 시작일부터 다시 매겨요.
// 기간이 줄면 빠지는 날은 spareDays 에 넣어 두고, 다시 늘리면 돌려놔요. (그날 일정도 지우지 않아요)
export function setRange(trip, start, end) {
  const len = dayCount(start, end), last = trip.days[trip.days.length - 1];
  const all = new Map([...(trip.spareDays || []), ...trip.days].map((d) => [d.n, d]));
  trip.days = Array.from({ length: len }, (_, i) => ({
    ...(all.get(i + 1) || { n: i + 1, city: last.city, title: '새로운 하루', wx: 'sun', hi: 0, lo: 0, note: '' }),
    date: addDays(start, i),
  }));
  trip.spareDays = [...all.values()].filter((d) => d.n > len);
  trip.start = start;
  trip.end = end;
}
