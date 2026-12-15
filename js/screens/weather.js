// 날씨: 여행 날짜에 대한 "과거 기록으로 본 예상"을 도시별 온도 범위로 보여줘요.
// (실제 예보가 아니에요. 실시간 날씨 연결은 이후 단계이고, 지금은 저장해 둔 값을 오프라인에서도 보여줘요.)
import { store } from '../store.js';
import { header } from '../components/header.js';
import { ic } from '../icons.js';
import { esc } from '../utils.js';

const MIN = -40, MAX = 35;                       // 막대 그래프 범위(°C)
const pct = (t) => ((Math.max(MIN, Math.min(MAX, t)) - MIN) / (MAX - MIN) * 100).toFixed(2);


function bar(p) {
  return `<div class="rng" role="img" aria-label="${esc(p.name)} 최저 ${p.lo}도 최고 ${p.hi}도, 10년 범위 ${p.min}도에서 ${p.max}도">
    <i class="wide" style="left:${pct(p.min)}%;width:${(pct(p.max) - pct(p.min)).toFixed(2)}%"></i>
    <i class="avg" style="left:${pct(p.lo)}%;width:${Math.max(1.5, pct(p.hi) - pct(p.lo)).toFixed(2)}%"></i>
    <span class="zero" style="left:${pct(0)}%"></span></div>`;
}

export default {
  id: 'weather', tab: 'more',

  async render() {
    const w = store.setting('weatherData');
    if (!w) return `${header('날씨')}<div class="card flat small muted" style="text-align:center;padding:24px">저장된 날씨 정보가 없어요.<br>실시간 날씨 연결은 이후 단계에서 추가돼요.</div>`;
    return `${header('날씨')}<div class="stack">
      <section class="card"><div class="row" style="gap:8px">${ic('alert')}<b>실제 예보가 아니에요</b></div>
        <div class="small muted" style="margin-top:6px">${esc(w.note)}<br>출처: ${esc(w.source)}</div></section>

      <div class="sec-t"><h3>여행 날짜 예상</h3><span>같은 날짜 과거 10년 평균</span></div>
      <section class="card stack" style="gap:16px">
        ${w.places.map((p) => `<div><div class="row sp"><b class="small">${esc(p.name)} <span class="muted">${esc(p.dates)}</span></b><span class="num small">${p.lo}° ~ ${p.hi}°</span></div>
          <div style="margin:7px 0 5px">${bar(p)}</div>
          <div class="row sp tiny muted"><span>${esc(p.txt)}</span><span class="num">10년 ${p.min}° ~ ${p.max}°</span></div></div>`).join('')}
        <div class="row tiny muted" style="gap:14px;flex-wrap:wrap"><span class="row" style="gap:5px"><i style="width:18px;height:8px;border-radius:9px;background:var(--brand);display:inline-block"></i>평균 최저~최고</span><span class="row" style="gap:5px"><i style="width:18px;height:8px;border-radius:9px;background:var(--brand-soft);display:inline-block"></i>10년 중 최저~최고</span><span>세로선 0°C</span></div></section>

      ${(w.tips || []).length ? `<div class="sec-t"><h3>옷차림 · 준비</h3><span>일정표 메모</span></div>
      <section class="card" style="padding:4px 14px">${(w.tips || []).map(([k, v]) => `<div class="ex" style="align-items:flex-start"><b class="small" style="width:86px;flex:none">${k}</b><span class="small muted">${esc(v)}</span></div>`).join('')}</section>` : ''}

      <div class="sec-t"><h3>작년, 여행과 같은 날짜</h3><span>참고</span></div>
      <section class="card" style="padding:4px 14px">${w.lastYear.map(([d, city, lo, hi, txt]) => `<div class="ex"><span class="num small" style="width:44px">${d}</span><span class="grow small">${esc(city)} · ${esc(txt)}</span><b class="num small">${lo}° / ${hi}°</b></div>`).join('')}</section>
    </div>`;
  },
};
