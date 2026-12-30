// 설정: 여행 계획 입력·데이터 관리로 가기, 하단 메뉴바의 앞 4칸을 고르고 순서를 정해요(마지막 칸 더보기는 고정). 구글 지도 키·지도 링크, 데이터 초기화도 여기서 해요.
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { store } from '../store.js';
import { loadSeed } from '../seed.js';
import { sheet, toast } from '../ui.js';
import { esc, formValues } from '../utils.js';
import { openMapKey } from '../components/mapKey.js';
import { mapsKey, mapsProblem } from '../map/gmap.js';
import { nav } from '../nav.js';
import { extraMode, setExtraMode, filmOn, setFilmOn, reelName, reelOpen, setReelOn } from '../lib/extra.js';
import { segment } from '../components/segment.js';
import { menuList, DEFAULT_TABS, barTabs, setBarTabs, menuItem, extraItem } from '../lib/tabs.js';
import { BUILD } from '../version.js';

// 관리자 로그인: '데이터 초기화' 카드(버튼 말고)를 길게 누르면 창이 떠요. 창을 닫으면 다시 잠겨요.
// (앱 코드에 적힌 비밀번호라서, 실수로 누르는 것을 막는 정도예요)
const ADMIN_PASSWORD = '1234';
const HOLD_MS = 2000;
let holdTimer = 0;
const stopHold = () => clearTimeout(holdTimer);

const sheetHead = (title) => `<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${title}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>`;

function openAdmin() {
  sheet.open(`${sheetHead('관리자 로그인')}
    <form data-form="admin" class="row" style="gap:8px"><input class="inp grow" name="pw" type="password" inputmode="numeric" autocomplete="off" placeholder="비밀번호" aria-label="관리자 비밀번호"><button class="btn sm" type="submit">로그인</button></form>`, {
    forms: {
      admin(form) {
        if (formValues(form).pw !== ADMIN_PASSWORD) { toast('비밀번호가 달라요'); form.reset(); return; }
        showAdmin();
      },
    },
  });
}

// 로그인한 뒤의 창: 숨겨 둔 메뉴를 이 기기에서 켜고 꺼요
function showAdmin() {
  const x = store.setting('extra'), mode = extraMode();
  const state = mode === 'on' ? '지금 켜 두었어요' : mode === 'off' ? '꺼 두었어요. 시각이 되어도 안 보여요'
    : `${x?.at ? x.at.replace('T', ' ') : '정해 둔 시각'} 부터 저절로 켜져요`;
  const block = (name, desc, control) => `<section class="card flat stack" style="gap:8px;margin-bottom:8px"><div><b>${name}</b><div class="tiny muted">${desc}</div></div>${control}</section>`;
  sheet.open(`${sheetHead('관리자')}
    ${x ? block(esc(x.name), state, segment([['auto', '자동'], ['on', '켜기'], ['off', '끄기']], mode)) : ''}
    ${block('여행 영상 만들기', '여행 기록의 버튼과 더보기 메뉴', segment([['on', '켜기'], ['off', '끄기']], filmOn() ? 'on' : 'off', 'film'))}
    ${reelName() ? block(esc(reelName()), '더보기 메뉴에 나와요. 앱을 다시 켜면 저절로 꺼져요', segment([['on', '켜기'], ['off', '끄기']], reelOpen() ? 'on' : 'off', 'reel')) : ''}`, {
    actions: {
      mode(el) { setExtraMode(el.dataset.v); nav.rerender(); showAdmin(); },
      reel(el) { setReelOn(el.dataset.v === 'on'); nav.rerender(); showAdmin(); },
      film(el) { setFilmOn(el.dataset.v === 'on'); nav.rerender(); showAdmin(); },
    },
  });
}

// 되돌릴 수 없는 일이라 창에서 한 번 더 확인해요
async function openReset() {
  const refill = !!(await loadSeed()); // 내 PC 에는 여행 데이터 파일이 있어서 다시 채워져요
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">데이터 초기화</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="card flat small" style="line-height:1.7">${ic('alert', 'sm')} 이 기기에 저장된 <b>일정·교통·숙소·지출·기록·사진·티켓·보관함·체크리스트·지도 키</b>를 모두 지워요. 되돌릴 수 없어요.<br>
      ${refill ? '지운 뒤에는 이 PC 의 여행 데이터 파일 내용으로 다시 시작해요.' : '지운 뒤에는 빈 상태가 돼요. 남길 것이 있으면 먼저 데이터 관리에서 내보내세요.'}</div>
    <button class="btn danger block" data-action="do-reset" style="margin-top:10px">${ic('trash', 'sm')}모두 지우기</button>
    <button class="btn line block" data-action="close" style="margin-top:8px">취소</button>`, {
    actions: {
      async 'do-reset'(el) {
        el.disabled = true;
        try { await store.resetAll(); location.hash = '#/home'; location.reload(); }
        catch (err) { console.error(err); toast('지우지 못했어요: ' + err.message); el.disabled = false; }
      },
    },
  });
}

// 배포한 앱은 1.0.년월일.시분 (예: 1.0.261230.1643), 내 PC 에서 바로 연 것은 '내 PC'
const versionText = () => (/^\d{8}-\d{4}/.test(BUILD) ? `버전 1.0.${BUILD.slice(2, 8)}.${BUILD.slice(9, 13)}` : '버전 1.0 · 내 PC');

const slot = (no, icon, body) => `<div class="row" style="gap:10px"><span class="num small" style="width:30px;flex:none">${no}번</span><span class="ibox gray">${ic(icon)}</span><div class="grow">${body}</div></div>`;

export default {
  id: 'settings', tab: 'more',

  async render() {
    const tabs = barTabs(), hasKey = !!mapsKey();
    const keyState = !hasKey ? '아직 키가 없어요' : mapsProblem() === 'key' ? '구글이 키를 받아 주지 않았어요' : '키가 저장돼 있어요';
    const links = ['plan', 'sync'].map(menuItem).map(([id, title, icon, desc]) =>
      `<button class="card row" data-go="${id}"><span class="ibox">${ic(icon)}</span><div class="grow"><b>${title}</b><div class="tiny muted">${desc}</div></div>${ic('chev')}</button>`).join('');
    return `${header('설정')}<div class="stack">${links}
      <section class="card stack" style="gap:10px"><div><b>하단 메뉴바</b>${extraItem() ? `<div class="small">지금 4번 칸에는 ${esc(extraItem()[1])} 메뉴가 보여요.</div>` : ''}<div class="tiny muted">왼쪽부터 순서대로예요. 이미 쓰는 메뉴를 고르면 두 칸이 서로 바뀌어요.</div></div>
        ${tabs.map((id, i) => slot(i + 1, menuItem(id)[2], `<select class="inp" data-change="slot" data-i="${i}" aria-label="${i + 1}번 칸">${menuList().map(([v, label]) => `<option value="${v}" ${v === id ? 'selected' : ''}>${label}</option>`).join('')}</select>`)).join('')}
        ${slot(tabs.length + 1, 'grid', '<span class="small">더보기 <span class="muted">(고정)</span></span>')}
        <button class="btn sm line" data-action="reset-tabs">처음 구성으로</button></section>
      <section class="card stack" style="gap:10px"><div><b>구글 지도 키</b><div class="tiny muted">지도 화면에서 진짜 구글 지도를 볼 때 써요. 이 기기에만 저장돼요.</div></div>
        <div class="row sp"><span class="small">${keyState}</span><button class="btn sm ${hasKey ? 'line' : ''}" data-action="gkey">${hasKey ? '키 바꾸기' : '키 넣기'}</button></div></section>
      <section class="card"><b>지도 링크</b><div class="tiny muted">지도 화면 제목 옆 링크 아이콘이 여는 주소예요. (구글 지도에서 공유한 링크)</div>
        <form data-form="maplink" class="row" style="gap:8px;margin-top:8px"><input class="inp grow" name="url" type="url" value="${esc(store.trip()?.mapLink || '')}" placeholder="https://maps.app.goo.gl/…" aria-label="지도 링크"><button class="btn sm" type="submit">저장</button></form></section>
      <section class="card" id="reset-card"><div class="row sp"><div><b>데이터 초기화</b><div class="tiny muted">이 기기의 데이터를 모두 지워요</div></div><button class="btn sm danger" data-action="reset">초기화</button></div></section>
      <div class="tiny muted num" style="text-align:center">${versionText()}</div></div>`;
  },

  changes: {
    slot(el) {
      const tabs = [...barTabs()], i = Number(el.dataset.i), used = tabs.indexOf(el.value);
      if (used >= 0) tabs[used] = tabs[i];
      tabs[i] = el.value;
      setBarTabs(tabs); nav.rerender();
    },
  },
  mount(el) {
    const card = el.querySelector('#reset-card');
    let x = 0, y = 0;
    card.addEventListener('pointerdown', (e) => {
      stopHold();
      if (e.button || e.target.closest('button')) return; // 초기화 버튼은 원래대로
      x = e.clientX; y = e.clientY;
      holdTimer = setTimeout(openAdmin, HOLD_MS);
    });
    card.addEventListener('pointermove', (e) => { if (Math.hypot(e.clientX - x, e.clientY - y) > 10) stopHold(); }); // 화면을 넘기는 중이면 취소
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) card.addEventListener(type, stopHold);
    card.addEventListener('contextmenu', (e) => e.preventDefault()); // 길게 눌렀을 때 폰의 메뉴가 뜨지 않게
  },

  unmount() { stopHold(); },

  actions: {
    'reset-tabs'() { setBarTabs(DEFAULT_TABS); nav.rerender(); },
    gkey() { openMapKey(); },
    reset() { openReset(); },
  },
  forms: {
    async maplink(form) {
      const url = formValues(form).url.trim(), trip = store.trip();
      if (url && !/^https:\/\//.test(url)) { toast('https:// 로 시작하는 주소를 넣어 주세요'); return; }
      trip.mapLink = url;
      await store.save('trips', trip); toast('저장했어요'); nav.rerender();
    },
  },
};
