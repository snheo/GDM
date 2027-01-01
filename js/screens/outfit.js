// 코디: 여행 전에 날짜별로 입을 옷 사진을 올려 두고, 가서 보고 입어요.
// 위에는 고른 날의 사진을 크게, 아래에는 전체 날짜를 3칸 달력으로 보여줘요. 사진은 이 기기에 저장해요.
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { showPhoto } from '../components/photoViewer.js';
import { toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, md, dow } from '../utils.js';
import { getNow } from '../config.js';
import { keepFile } from '../lib/missions.js';
import { weatherOf, refreshWeather } from '../lib/weather.js';

const KEY = 'outfit:'; // 설정 'outfit:날짜' = { f: 파일 }
let pick = null, urls = [];
const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
const label = (d) => `${md(d.date)}(${dow(d.date)})`;

// 날씨 안내의 '1/3~5' 같은 기간에 이 날이 들어가는지
function covers(dates, iso) {
  const x = /^(\d+)\/(\d+)(?:~(\d+))?$/.exec(dates || ''), m = Number(iso.slice(5, 7)), d = Number(iso.slice(8));
  return !!x && m === Number(x[1]) && d >= Number(x[2]) && d <= Number(x[3] || x[2]);
}
// 받아 둔 예보가 있으면 그것을, 없으면 예년 기온을 보여줘요. 옮겨 가는 날은 도착하는 곳 기준이에요
function tempOf(day) {
  const f = weatherOf(day);
  if (f) return { kind: '예보', text: `${f.lo}°/${f.hi}°` };
  const p = (store.setting('weatherData')?.places || []).filter((x) => covers(x.dates, day.date)).pop();
  return p ? { kind: '예년', text: `${p.lo}°/${p.hi}°` } : null;
}

async function loadPhotos(days) {
  const map = new Map();
  for (const d of days) {
    const f = store.setting(KEY + d.date)?.f, rec = f && await db.get('files', f);
    if (!rec) continue;
    const u = URL.createObjectURL(rec.blob);
    urls.push(u); map.set(d.date, u);
  }
  return map;
}

const chooser = '<input type="file" accept="image/*" data-change="put" hidden>';

function hero(day, src) {
  const t = tempOf(day);
  return `<section class="card of-hero">
    <div class="row sp"><div class="grow"><b class="of-date num">${label(day)}</b><div class="tiny muted">${esc(day.city || '')}</div></div>${t ? `<span class="pill gray num">${t.kind} ${t.text}</span>` : ''}</div>
    ${src ? `<button class="of-big" data-action="zoom" aria-label="${label(day)} 코디 전체화면으로 보기"><img src="${src}" alt="${label(day)} 코디"></button>
      <div class="grid2"><label class="btn line sm">${ic('camera', 'sm')}사진 바꾸기${chooser}</label><button class="btn line sm" data-action="drop">${ic('trash', 'sm')}빼기</button></div>`
    : `<label class="of-big empty">${ic('camera')}<b>사진 올리기</b><span class="tiny muted">이날 입을 옷을 찍어서 넣어 두세요</span>${chooser}</label>`}
  </section>`;
}

function tile(day, src, today) {
  const t = tempOf(day);
  return `<button class="of-tile" data-action="day" data-d="${day.date}" aria-pressed="${day.date === pick}" aria-label="${label(day)} 코디 ${src ? '있음' : '없음'}">
    <span class="cap"><b class="num">${md(day.date)} ${dow(day.date)}</b><small class="num">${t ? t.text : ''}</small></span>
    <span class="thumb">${src ? `<img src="${src}" alt="">` : ic('plus')}${day.date === today ? '<em>오늘</em>' : ''}</span></button>`;
}

export default {
  id: 'outfit', tab: 'more',

  async render() {
    freeUrls();
    const days = store.trip().days, today = getNow().date;
    if (!days.some((d) => d.date === pick)) pick = (days.find((d) => d.date === today) || days[0]).date;
    const photos = await loadPhotos(days), day = days.find((d) => d.date === pick);
    return `${header('코디', { right: `<span class="pill gray num">${photos.size}/${days.length}일</span>` })}<div class="stack">
      ${hero(day, photos.get(pick))}
      <div class="of-grid">${days.map((d) => tile(d, photos.get(d.date), today)).join('')}</div>
    </div>`;
  },

  mount() { refreshWeather().then((changed) => { if (changed && location.hash === '#/outfit') nav.rerender(); }); },

  // 다른 화면으로 나갔다가 다시 들어오면 오늘 코디부터 보여줘요
  unmount() { freeUrls(); if (location.hash !== '#/outfit') pick = null; },

  actions: {
    async day(el) {
      pick = el.dataset.d;
      await nav.rerender();
      document.getElementById('screen').scrollTo({ top: 0, behavior: 'smooth' }); // 위의 큰 사진이 보이게
    },
    zoom(el) { const img = el.querySelector('img'); showPhoto(img.src, img.alt); },
    async drop() {
      const date = pick, f = store.setting(KEY + date)?.f;
      await store.setSetting(KEY + date, {});
      if (f) await db.delete('files', f);
      toast('뺐어요');
      nav.rerender();
    },
  },

  changes: {
    async put(el) {
      const file = el.files[0], date = pick;
      if (!file) return;
      if (!file.type.startsWith('image/')) { toast('사진을 골라 주세요'); return; }
      try {
        const old = store.setting(KEY + date)?.f, kept = await keepFile(file, `코디 ${date.slice(5)}`, 'outfit');
        await store.setSetting(KEY + date, { f: kept.f });
        if (old) await db.delete('files', old);
      } catch (err) { toast(err.message); }
      nav.rerender();
    },
  },
};
