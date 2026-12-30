// 앱을 켤 때 잠깐 보여주는 시작 화면. 날짜에 맞는 그림을 골라 보여주고,
// 1.5초가 지나면 저절로, 그 전에 한 번 누르면 바로 넘어가요.
import { store } from '../store.js';
import { ui } from '../ui.js';
import { tripPhase, getNow } from '../config.js';
import { extraOpen } from '../lib/extra.js';
import { tripRegions, regionIndex } from '../lib/regions.js';

const SHOW_MS = 1500;
// 시작 화면 아래의 브랜드 표시: 곰 · 이름 · 토끼 (그림자 모양)
const mark = (body) => `<svg viewBox="-16 -25 32 42" aria-hidden="true">${body}</svg>`;
const BEAR = mark('<circle cx="-10" cy="-2" r="5.5"/><circle cx="10" cy="-2" r="5.5"/><ellipse cx="0" cy="5" rx="15" ry="12"/>');
const BUNNY = mark('<ellipse cx="-5" cy="-12" rx="4" ry="12" transform="rotate(-7 -5 -12)"/><ellipse cx="5" cy="-12" rx="4" ry="12" transform="rotate(7 5 -12)"/><ellipse cx="0" cy="5" rx="14" ry="11"/>');
const BRAND = `<div class="sbrand">${BEAR}<span><b>Gil-DongMu</b><small>by SNeJ</small></span>${BUNNY}</div>`;
// 그날 제목에 이 말이 있으면 그 그림
const BY_TITLE = [['오로라', 'aurora'], ['디즈니', 'park'], ['조슈아', 'joshua'], ['영화', 'dance'], ['라라랜드', 'dance'], ['농구', 'basketball']];
// 그 밖의 날은 지역 순서로: 두 번째 지역 / 세 번째 지역만 어울리는 그림이 있어요
const BY_REGION = [null, 'aurora', 'beach'];

// 출발 전에는 결혼식 그림, 첫날은 출발 그림, 특별히 어울리는 그림이 없는 날(여행 뒤, 데이터가 없을 때 포함)은 표지 그림이에요.
export function dayImage() { // 홈 카드의 작은 그림도 같은 규칙을 써요
  const trip = store.trip();
  // 때가 되면 나타나는 메뉴가 열리는 날은 그 시각부터 자정까지 그 그림이에요
  const x = extraOpen();
  if (x && getNow().date === x.at.slice(0, 10)) return 'aaday';
  const phase = trip && tripPhase(trip);
  if (phase?.state === 'before') return 'wedding';
  const dayNo = phase?.dayNo;
  if (!dayNo) return 'cover';
  if (dayNo === 1) return 'departure';
  const title = trip.days.find((d) => d.n === dayNo)?.title || '';
  // 영화 데이는 오전에는 워너 스튜디오, 낮 12시부터는 라라랜드 그림
  if (title.includes('영화') && getNow().time < '12:00') return 'warner';
  const hit = BY_TITLE.find(([word]) => title.includes(word));
  if (hit) return hit[1];
  if (dayNo === trip.days.length) return 'cover';
  const regions = tripRegions(trip, store.all('stays'));
  if (!regions.length) return 'cover';
  // 옮겨 가는 날은 initUiState 가 지금 시각으로 정해 둔 지역(ui.region)을 따라요
  return BY_REGION[regionIndex(regions, dayNo, ui.region)] || 'cover';
}

// 홈의 작은 그림을 눌렀을 때: 원본 그림을 시작 화면처럼 크게 보여줘요.
// 저절로 닫히지 않고, 한 번 누르거나 뒤로가기를 누르면 닫혀요.
export function showPicture(src) {
  if (document.querySelector('.splash')) return;
  const el = document.createElement('div');
  el.className = 'splash';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '그림 크게 보기');
  el.innerHTML = `<img class="bg" src="${src}" alt=""><img class="pic" src="${src}" alt="">`;
  el.querySelector('.pic').addEventListener('load', () => el.classList.add('on'));

  const close = () => {
    window.removeEventListener('popstate', close);
    window.removeEventListener('hashchange', close);
    el.classList.add('out');
    setTimeout(() => el.remove(), 300);
  };
  history.pushState({ picture: true }, ''); // 뒤로가기가 화면을 옮기지 않고 그림만 닫게
  window.addEventListener('popstate', close);
  window.addEventListener('hashchange', close);
  el.addEventListener('click', () => history.back(), { once: true });
  document.getElementById('app').append(el);
}

export function showSplash() {
  const src = `img/splash/${dayImage()}.jpg`;
  const el = document.createElement('div');
  el.className = 'splash';
  el.innerHTML = `<img class="bg" src="${src}" alt=""><img class="pic" src="${src}" alt="">${BRAND}`;

  const close = () => {
    clearTimeout(timer);
    el.classList.add('out');
    setTimeout(() => el.remove(), 300);
  };
  let timer = setTimeout(close, 4000); // 그림을 못 읽어도 화면이 가려진 채 남지 않게
  const pic = el.querySelector('.pic');
  pic.addEventListener('load', () => { // 1.5초는 그림이 보이기 시작한 때부터 세요
    clearTimeout(timer);
    if (el.classList.contains('out')) return;
    el.classList.add('on');
    timer = setTimeout(close, SHOW_MS);
  });
  pic.addEventListener('error', () => { clearTimeout(timer); el.remove(); });
  el.addEventListener('click', close, { once: true });
  document.getElementById('app').append(el);
}
