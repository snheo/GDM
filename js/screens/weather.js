// 날씨: 여행 날짜별 예보(Open-Meteo, lib/weather.js)와 "작년 같은 날짜" 참고 기록. 예보가 없는 날은 비워 둬요.
import { store } from '../store.js';
import { header } from '../components/header.js';
import { ui } from '../ui.js';
import { nav } from '../nav.js';
import { ic } from '../icons.js';
import { esc, md, dow } from '../utils.js';
import { tripPhase } from '../config.js';
import { weatherOf, weatherLook, refreshWeather } from '../lib/weather.js';

// 고른 날짜의 큰 카드와 날짜별 목록
function forecast(trip) {
  const days = trip.days;
  const today = tripPhase(trip).dayNo;
  const sel = days.find((d) => d.date === ui.wdate) || days.find((d) => d.n === today) || days[0];
  if (!sel) return '';
  ui.wdate = sel.date;
  const w = weatherOf(sel), look = w && weatherLook(w.code);
  return `<section class="card">
      <div class="tiny muted">Day ${sel.n} · ${md(sel.date)}(${dow(sel.date)}) · ${esc(sel.city)}</div>
      ${w ? `<div class="row" style="gap:12px;margin-top:6px">${ic(look[0], 'xl')}<div><div class="big num">${w.lo}° / ${w.hi}°</div><div class="small muted">${look[1]} · 최저 / 최고</div></div></div>` : ''}</section>
    <div class="sec-t"><h3>날짜별 예보</h3><span>Open-Meteo</span></div>
    <section class="card" style="padding:4px 10px">${days.map((d) => { const x = weatherOf(d);
      return `<button class="wrow" data-action="wday" data-date="${d.date}" aria-current="${d.date === sel.date}"><span class="num">${md(d.date)}(${dow(d.date)})</span><span class="grow">${esc(d.city)}</span>${x ? `${ic(weatherLook(x.code)[0], 'sm')}<b class="num">${x.lo}° / ${x.hi}°</b>` : ''}</button>`; }).join('')}</section>`;
}

export default {
  id: 'weather', tab: 'more',

  actions: { wday(el) { ui.wdate = el.dataset.date; document.getElementById('screen').scrollTop = 0; nav.rerender(); } },

  mount() {
    refreshWeather().then((changed) => { if (changed && location.hash === '#/weather') nav.rerender(); });
  },

  async render() {
    const lastYear = store.setting('weatherData')?.lastYear || [];
    return `${header('날씨', { back: nav.prev === 'timeline' ? 'timeline' : 'home' })}<div class="stack">${forecast(store.trip())}
      ${lastYear.length ? `<div class="sec-t"><h3>작년, 여행과 같은 날짜</h3><span>참고</span></div>
      <section class="card" style="padding:4px 14px">${lastYear.map(([d, city, lo, hi, txt]) => `<div class="ex"><span class="num small" style="width:44px">${d}</span><span class="grow small">${esc(city)} · ${esc(txt)}</span><b class="num small">${lo}° / ${hi}°</b></div>`).join('')}</section>` : ''}
    </div>`;
  },
};
