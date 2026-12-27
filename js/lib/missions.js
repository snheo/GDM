// 날짜별 미션. 일정 데이터의 "오늘의 사진"·"기념" 글을 ' · ' 로 나눠 하나씩 미션으로 만들고,
// 미션 화면에서 직접 추가한 것(day.missions)을 더해요. 했는지는 day.missionDone 에 저장해요.
import { store } from '../store.js';

export const MISSION_TYPES = { photo: ['camera', '사진'], celebrate: ['heart', '기념'], extra: ['flag', '미션'] };
const split = (text) => String(text || '').split(' · ').map((x) => x.trim()).filter(Boolean);

export function missionsOf(day) {
  const done = day.missionDone || {};
  const rows = [
    ...split(day.photo).map((text) => ['photo', text, day.photoDone]),
    ...split(day.celebrate).map((text) => ['celebrate', text, day.celebrateDone]),
    ...(day.missions || []).map((text) => ['extra', text, false]),
  ];
  // done 값이 아직 없으면 예전의 "사진 했음 / 기념 했음" 표시를 따라요
  return rows.map(([type, text, legacy]) => { const key = `${type}:${text}`; return { key, type, text, done: done[key] ?? !!legacy }; });
}

async function change(dayNo, fn) {
  const trip = store.trip(), day = trip.days.find((d) => d.n === dayNo);
  if (!day) return;
  // 먼저 지금 상태를 모두 적어 둬야, 하나를 풀 때 다른 것이 같이 풀리지 않아요
  day.missionDone = Object.fromEntries(missionsOf(day).map((m) => [m.key, m.done]));
  fn(day);
  const list = missionsOf(day);
  const all = (type) => { const of = list.filter((m) => m.type === type); return of.length > 0 && of.every((m) => m.done); };
  day.photoDone = all('photo'); day.celebrateDone = all('celebrate');
  await store.save('trips', trip);
}

export const toggleMission = (dayNo, key) => change(dayNo, (day) => { day.missionDone[key] = !day.missionDone[key]; });
export const addMission = (dayNo, text) => change(dayNo, (day) => { if (!(day.missions || []).includes(text)) day.missions = [...(day.missions || []), text]; });
export const removeMission = (dayNo, text) => change(dayNo, (day) => { day.missions = (day.missions || []).filter((x) => x !== text); delete day.missionDone['extra:' + text]; });
