// 밤마다 어디서 자는지. 숙소 요약과 일정 요약이 같이 써요.
import { store } from '../store.js';

export const stayList = () => [...store.all('stays')].filter((s) => s.checkIn && s.checkOut).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
export const shortName = (s) => s.name.replace(/\s*\([^)]*\)\s*$/, ''); // "이름 (도시)" 의 괄호는 빼요
export const nightOf = (date) => stayList().find((s) => s.checkIn.slice(0, 10) <= date && date < s.checkOut.slice(0, 10)) || null;

// 도시마다 정해진 색 (c0~c4). 숙소가 없는 곳은 cx
export function cityColor(stay) {
  if (!stay) return 'cx';
  const cities = [...new Set(stayList().map((s) => s.city || s.name))];
  return 'c' + (cities.indexOf(stay.city || stay.name) % 5);
}

// 마지막 날을 뺀 밤마다: 숙소가 있으면 그 숙소, 없는데 그날 비행기를 타면 기내
export function nights(trip) {
  return trip.days.slice(0, -1).map((d) => {
    const stay = nightOf(d.date);
    return { date: d.date, stay, air: !stay && store.all('transports').some((t) => t.kind === 'plane' && t.date === d.date) };
  });
}
