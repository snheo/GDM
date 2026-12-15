// 데스크톱에서 폰 옆에 보이는 설명 패널 (화면 바로가기, 테마 전환, 예시 데이터 되돌리기)
import { ic } from '../icons.js';
import { store } from '../store.js';
import { nav } from '../nav.js';
import { toast } from '../ui.js';
import { SCREEN_LIST } from '../screens/index.js';

let confirmReset = false;

export function renderSide(activeId) {
  const side = document.getElementById('side');
  side.innerHTML = `
    <div class="brand"><div class="logo" aria-hidden="true"><svg class="ic lg" viewBox="0 0 24 24" style="width:30px;height:30px;stroke-width:2"><path d="M4 19c4-1 3-6 7-6s3 5 9-8"/><circle cx="5" cy="19" r="1.6" class="fill"/><path d="M20 5l-.1 3.2M20 5l-3.2.2"/></svg></div>
      <div><h1>길동무</h1><small>나의 여행 파트너</small></div></div>
    <div><h2>화면 바로가기</h2><div class="nav-list">${SCREEN_LIST.map(([id, label, icon]) =>
      `<button data-side-go="${id}" aria-current="${id === activeId}">${ic(icon, 'sm')}${label}</button>`).join('')}</div></div>
    <div class="rule-box"><b>이 화면은 PC 에서 볼 때만 나와요</b>
      <ul><li>폰에서는 화면 전체가 앱으로 보여요</li><li>입력한 내용은 이 브라우저의 IndexedDB 에 저장돼요</li><li>폰으로 옮길 때는 "데이터" 화면에서 암호화 파일로 내보내요</li><li>주소 뒤에 <span class="mono">?now=2027-01-05T14:00</span> 을 붙이면 그 시각의 화면을 미리 볼 수 있어요</li></ul></div>
    <div class="side-btns"><button data-side="theme">밝게/어둡게</button><button data-side="reset">${confirmReset ? '정말 되돌릴까요? 한 번 더' : '처음 상태로 되돌리기'}</button></div>`;

  side.onclick = async (e) => {
    const go = e.target.closest('[data-side-go]');
    if (go) { nav.go(go.dataset.sideGo); return; }
    const b = e.target.closest('[data-side]');
    if (!b) return;
    if (b.dataset.side === 'theme') {
      const r = document.documentElement;
      const dark = r.dataset.theme ? r.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
      r.dataset.theme = dark ? 'light' : 'dark';
      try { localStorage.setItem('theme', r.dataset.theme); } catch { /* 무시 */ }
    } else if (b.dataset.side === 'reset') {
      if (!confirmReset) { confirmReset = true; renderSide(activeId); return; }
      confirmReset = false;
      const filled = await store.resetAll();
      toast(filled ? '내 여행 데이터로 다시 채웠어요' : '모두 지웠어요');
      nav.rerender();
    }
  };
}
