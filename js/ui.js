// 화면 공통 도구: 화면 상태(ui), 토스트(작은 알림), 하단 시트(팝업), 버튼 클릭 연결(delegate)

// 화면을 오가도 유지되는 "현재 보고 있는 상태"
export const ui = {
  day: 1,            // 일정/지도에서 보고 있는 날짜(Day 번호) — 시작할 때 오늘 기준으로 정해요 (main.js)
  wdate: '',         // 날씨 화면에서 보고 있는 날짜
  region: null,      // 일정·지도 탭에서 고른 지역 번호 또는 'all' (없으면 날짜에 맞춰 정해요)
  jregion: null,     // 여행 기록 화면에서 고른 지역
  filter: {},        // 목록 화면(지출·교통·보관함·체크리스트·날씨)에서 고른 지역 이름. 없으면 전체
  sel: null,         // 선택한 일정 카드 id
  layers: [],        // 지도에 겹쳐 보는 다른 날(Day 번호)
  stayLayer: false,  // 지도에 숙소 레이어를 켰는지
  wc: '교토',        // 날씨 도시
  jdate: '',         // 기록 화면에서 보고 있는 날짜 — 시작할 때 정해요 (main.js)
};

// ---- 토스트 ----
let toastTimer = 0;
export function toast(msg) {
  clearTimeout(toastTimer);
  document.querySelectorAll('.toast').forEach((e) => e.remove());
  const t = document.createElement('div');
  t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg;
  document.getElementById('app').appendChild(t);
  toastTimer = setTimeout(() => t.remove(), 2600);
}

// ---- 하단 시트 ----
// 시트를 열 때 방문 기록을 한 칸 쌓아요. 그래야 안드로이드의 뒤로가기가 화면을 옮기지 않고 시트만 닫아요.
let sheetHandlers = {};
let goingBack = false; // 시트를 닫으면서 history.back() 을 불러 둔 상태
const sheetInHistory = () => !!history.state?.sheet;
const pushSheetState = () => history.pushState({ ...history.state, sheet: true }, ''); // 보관함의 열린 폴더 같은 정보는 그대로
function hideSheet() {
  const s = document.getElementById('sheet');
  s.hidden = true; s.innerHTML = ''; sheetHandlers = {};
}
export const sheet = {
  // html: 시트 안에 들어갈 내용, handlers: { actions, forms, changes, mount }
  open(html, handlers = {}) {
    const s = document.getElementById('sheet');
    s.innerHTML = `<div class="in" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    s.hidden = false; sheetHandlers = handlers;
    if (!goingBack && !sheetInHistory()) pushSheetState();
    handlers.mount?.(s);
  },
  // X 버튼·바깥 누르기·저장 뒤에 닫을 때는 쌓아 둔 기록도 같이 되돌려요
  close() {
    if (!this.isOpen) return;
    hideSheet();
    if (sheetInHistory() && !goingBack) { goingBack = true; history.back(); }
  },
  get isOpen() { return !document.getElementById('sheet').hidden; },
};

export function initSheet() {
  const s = document.getElementById('sheet');
  s.addEventListener('click', (e) => {
    if (e.target === s || e.target.closest('[data-action="close"]')) { sheet.close(); e.stopPropagation(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.isOpen) sheet.close(); });
  if (sheetInHistory()) history.replaceState(null, ''); // 새로고침 전에 남은 기록 정리
  window.addEventListener('popstate', () => {
    if (goingBack) { goingBack = false; if (sheet.isOpen) pushSheetState(); return; } // 그 사이 새 시트를 열었으면 다시 쌓아요
    if (sheet.isOpen && !sheetInHistory()) hideSheet(); // 뒤로가기를 누른 경우
  });
  window.addEventListener('hashchange', () => { if (sheet.isOpen) hideSheet(); }); // 다른 화면으로 옮기면 닫아요
  delegate(s, () => sheetHandlers);
}

// ---- 클릭/제출/변경을 한 곳에서 받아서 화면별 함수로 연결 ----
// HTML 에 data-action="이름" 이라고 쓰면, 화면 파일의 actions 안 "이름" 함수가 실행돼요.
// <form data-form="이름"> 은 forms, data-change="이름" 은 changes 에 연결돼요.
export function delegate(root, getHandlers) {
  const dataset = (el, name) => el?.closest?.(`[data-${name}]`);
  root.addEventListener('click', (e) => {
    const el = dataset(e.target, 'action');
    if (!el || !root.contains(el)) return;
    const fn = getHandlers().actions?.[el.dataset.action];
    if (fn) fn(el, e);
  });
  root.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest?.('[data-action][role="button"]');
    if (!el || e.target.closest('a,button')) return; // 안에 있는 링크·버튼은 원래대로 동작해요
    e.preventDefault();
    getHandlers().actions?.[el.dataset.action]?.(el, e);
  });
  root.addEventListener('submit', (e) => {
    const form = e.target.closest('[data-form]');
    if (!form) return;
    e.preventDefault();
    getHandlers().forms?.[form.dataset.form]?.(form, e);
  });
  root.addEventListener('change', (e) => {
    const el = dataset(e.target, 'change');
    if (el) getHandlers().changes?.[el.dataset.change]?.(el, e);
  });
}
