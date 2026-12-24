// 화면 공통 도구: 화면 상태(ui), 토스트(작은 알림), 하단 시트(팝업), 버튼 클릭 연결(delegate)

// 화면을 오가도 유지되는 "현재 보고 있는 상태"
export const ui = {
  day: 1,            // 일정/지도에서 보고 있는 날짜(Day 번호) — 시작할 때 오늘 기준으로 정해요 (main.js)
  tl: 'list',        // 일정 보기 방식: list | map
  region: null,      // 일정 탭에서 고른 지역 번호 (없으면 날짜에 맞춰 정해요)
  sel: null,         // 선택한 일정 카드 id
  layers: [],        // 지도에 겹쳐 보는 다른 날(Day 번호)
  stayLayer: false,  // 지도에 숙소 레이어를 켰는지
  vf: '전체',        // 보관함 필터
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
let sheetHandlers = {};
export const sheet = {
  // html: 시트 안에 들어갈 내용, handlers: { actions, forms, changes, mount }
  open(html, handlers = {}) {
    const s = document.getElementById('sheet');
    s.innerHTML = `<div class="in" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div>`;
    s.hidden = false; sheetHandlers = handlers;
    handlers.mount?.(s);
  },
  close() {
    const s = document.getElementById('sheet');
    s.hidden = true; s.innerHTML = ''; sheetHandlers = {};
  },
  get isOpen() { return !document.getElementById('sheet').hidden; },
};

export function initSheet() {
  const s = document.getElementById('sheet');
  s.addEventListener('click', (e) => {
    if (e.target === s || e.target.closest('[data-action="close"]')) { sheet.close(); e.stopPropagation(); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && sheet.isOpen) sheet.close(); });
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
    if (!el) return;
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
