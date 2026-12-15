// 여러 파일에서 같이 쓰는 작은 도구 함수들

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

// 사용자가 입력한 글자를 HTML 에 안전하게 넣기 위해 특수문자를 바꿔요.
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
));

export const uid = () =>
  (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

export const jpy = (n) => '¥' + Math.round(n).toLocaleString('ko-KR');
export const krw = (n) => '₩' + Math.round(n).toLocaleString('ko-KR');

export function fmtBytes(n) {
  if (n < 1024) return n + 'B';
  if (n < 1048576) return (n / 1024).toFixed(0) + 'KB';
  return (n / 1048576).toFixed(1) + 'MB';
}

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
export const md = (iso) => { const [, m, d] = iso.split('-'); return `${+m}/${+d}`; };
export const dow = (iso) => { const [y, m, d] = iso.split('-').map(Number); return DOW[new Date(y, m - 1, d).getDay()]; };
export function addDays(iso, n) {
  const [y, m, d] = iso.split('-').map(Number); const t = new Date(y, m - 1, d + n);
  const p = (v) => String(v).padStart(2, '0');
  return `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}`;
}

export function stamp() {
  const d = new Date(); const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 파일 내려받기 (브라우저의 "다운로드" 폴더로 저장돼요)
export function download(blob, name) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

// 클립보드로 복사 (안 되면 임시 입력창을 이용)
export async function copyText(t) {
  try { await navigator.clipboard.writeText(t); return true; }
  catch {
    const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* 무시 */ }
    ta.remove(); return ok;
  }
}

// 입력 폼의 값을 { 이름: 값 } 으로 읽어요.
export const formValues = (form) => Object.fromEntries(new FormData(form));

// 글 속의 https 주소를 눌러 열 수 있는 링크로 바꿔요. (먼저 esc 한 글에 써요)
export const linkify = (escaped) => escaped.replace(/(https?:\/\/[^\s<]+)/g, (u) => `<a href="${u}" target="_blank" rel="noopener" style="color:var(--brand);text-decoration:underline;word-break:break-all">${u}</a>`);
