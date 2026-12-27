// 날짜별 날씨 예보. 무료 서비스 Open-Meteo(키 필요 없음)에서 받아 와요. https://open-meteo.com
// 보내는 것은 그날 머무는 곳의 대략 위치(약 10km 단위)뿐이에요.
// 예보는 오늘부터 약 2주 뒤까지만 나와요. 그 밖의 날짜는 비워 둬요. 한 번 받은 값은 저장해서 인터넷 없이도 보여요.
import { store } from '../store.js';
import { dayPlans } from './plans.js';

const API = 'https://api.open-meteo.com/v1/forecast';
const AHEAD = 16, PAST = 14;               // 받을 수 있는 범위(일)
const FRESH_MS = 3 * 60 * 60 * 1000;       // 3시간 안에 받았으면 다시 받지 않아요
const RETRY_MS = 60000;

// 그날 날씨를 볼 위치: "필수" 일정 중 마지막 장소 → 없으면 그날 마지막 장소
function dayPlace(n) {
  const spots = dayPlans(n).filter((p) => p.lat != null && p.lon != null);
  const spot = spots.filter((p) => p.star === 'must').pop() || spots.pop();
  return spot ? `${spot.lat.toFixed(1)},${spot.lon.toFixed(1)}` : '';
}

const cache = () => store.setting('forecast') || { at: 0, key: '', days: {} };

// 그 날의 예보 { code, lo, hi } 또는 null. 일정의 장소가 바뀌었으면 예전 값은 쓰지 않아요
export function weatherOf(day) {
  const w = cache().days[day.date];
  return w && w.place === dayPlace(day.n) ? w : null;
}

// WMO 날씨 코드 → 아이콘과 이름
export function weatherLook(code) {
  if (code <= 1) return ['sun', '맑음'];
  if (code === 2) return ['partly', '구름 조금'];
  if (code === 3) return ['cloud', '흐림'];
  if (code <= 48) return ['fog', '안개'];
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return ['snow', '눈'];
  if (code >= 95) return ['storm', '뇌우'];
  return ['rain', '비'];
}

let running = null;
let failedAt = 0;

// 새로 저장했으면 true
export function refreshWeather({ force = false } = {}) {
  const trip = store.trip();
  if (!trip) return Promise.resolve(false);
  const today = Date.now();
  const inRange = (d) => { const diff = (new Date(d.date + 'T12:00') - today) / 86400000; return diff > -PAST && diff < AHEAD; };
  const targets = trip.days.filter(inRange).map((d) => ({ date: d.date, place: dayPlace(d.n) })).filter((t) => t.place);
  if (!targets.length) return Promise.resolve(false);
  const places = [...new Set(targets.map((t) => t.place))];
  const key = targets.map((t) => t.date + '@' + t.place).join('|');
  const old = cache();
  if (!force && ((old.key === key && today - old.at < FRESH_MS) || today - failedAt < RETRY_MS)) return Promise.resolve(false);

  running ??= (async () => {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 8000);
    try {
      const url = `${API}?latitude=${places.map((p) => p.split(',')[0]).join(',')}&longitude=${places.map((p) => p.split(',')[1]).join(',')}`
        + `&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=${AHEAD}&past_days=${PAST}`;
      const res = await fetch(url, { signal: stop.signal, cache: 'no-store' });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const body = await res.json();
      const list = Array.isArray(body) ? body : [body]; // 위치가 하나면 배열이 아니에요
      const days = { ...old.days };
      for (const t of targets) {
        const daily = list[places.indexOf(t.place)]?.daily;
        const i = daily?.time.indexOf(t.date) ?? -1;
        if (i < 0) continue;
        const code = daily.weather_code[i], lo = daily.temperature_2m_min[i], hi = daily.temperature_2m_max[i];
        if (code == null || lo == null || hi == null) continue;
        days[t.date] = { code, lo: Math.round(lo), hi: Math.round(hi), place: t.place };
      }
      await store.setSetting('forecast', { at: today, key, days });
      return true;
    } catch (err) {
      console.warn('날씨를 받지 못했어요', err);
      failedAt = Date.now();
      return false;
    } finally { clearTimeout(timer); running = null; }
  })();
  return running;
}
