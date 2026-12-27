// 지역 = 숙소가 있는 도시. 체크인하는 날부터 체크아웃하는 날까지가 그 지역이라,
// 옮겨 가는 날은 두 지역에 모두 들어가요. 숙소를 고치면 지역도 따라 바뀌어요.

// [{ name, days: [day, …] }] 를 여행 순서대로 돌려줘요. 숙소 정보가 없으면 빈 배열이에요.
export function tripRegions(trip, stays) {
  const regions = [];
  const sorted = stays.filter((s) => s.city && s.checkIn && s.checkOut).sort((a, b) => a.checkIn.localeCompare(b.checkIn));
  for (const s of sorted) {
    const from = s.checkIn.slice(0, 10), to = s.checkOut.slice(0, 10);
    const days = trip.days.filter((d) => d.date >= from && d.date <= to);
    if (!days.length) continue;
    const last = regions[regions.length - 1];
    if (last && last.name === s.city) days.forEach((d) => { if (!last.days.includes(d)) last.days.push(d); }); // 같은 도시에서 숙소만 옮긴 경우
    else regions.push({ name: s.city, days });
  }
  if (!regions.length) return regions;
  // 어느 숙박에도 안 걸리는 날(귀국해서 도착하는 날 등)은 바로 앞 지역에 붙여요.
  for (const d of trip.days) {
    if (regions.some((r) => r.days.includes(d))) continue;
    const before = regions.filter((r) => r.days[0].date < d.date);
    (before[before.length - 1] || regions[0]).days.push(d);
  }
  regions.forEach((r) => r.days.sort((a, b) => a.n - b.n));
  return regions;
}

// 옮겨 가는 날, 지금 시각에 있는 지역 번호. 도착 시각 전에는 떠나는 지역, 그 뒤로는 도착하는 지역이에요.
// 도착 시각은 그날 마지막 항공편의 도착 시각이고, 비행기가 없는 날은 새 숙소의 체크인 시각이에요.
// (위치가 아니라 폰의 시계로만 정해요.) 옮겨 가는 날이 아니면 null 이에요.
export function regionIndexAt(regions, date, time, transports, stays) {
  const here = regions.map((r, i) => (r.days.some((d) => d.date === date) ? i : -1)).filter((i) => i >= 0);
  if (here.length < 2) return null;
  const from = here[0], to = here[here.length - 1];
  const flight = transports.filter((t) => t.kind === 'plane' && t.date === date && /^\d\d:\d\d/.test(t.arrTime || ''))
    .map((t) => t.arrTime.slice(0, 5)).sort().pop();
  const stay = stays.find((s) => s.city === regions[to].name && s.checkIn.slice(0, 10) === date);
  const arrive = flight || stay?.checkIn.slice(11, 16) || '12:00';
  return time < arrive ? from : to;
}

// 그 날짜·시각에 있는 지역 이름 (여행 기간이 아니면 '')
export function regionNameAt(regions, date, time, transports, stays) {
  const i = regionIndexAt(regions, date, time, transports, stays) ?? regions.findIndex((r) => r.days.some((d) => d.date === date));
  return regions[i]?.name || '';
}

// 지금 보는 날짜가 들어 있는 지역 번호. 마지막에 고른 지역에 그 날짜가 있으면 그대로 두고,
// 아니면 (옮겨 가는 날은) 도착하는 쪽 지역이에요.
export function regionIndex(regions, dayN, picked) {
  const has = (r) => !!r && r.days.some((d) => d.n === dayN);
  if (has(regions[picked])) return picked;
  for (let i = regions.length - 1; i >= 0; i--) if (has(regions[i])) return i;
  return 0;
}
