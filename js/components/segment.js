// 제목줄 아래의 보기 고르기 (예: 요약 | 상세). 누르면 화면의 actions.mode 가 불려요.
export const segment = (items, value) => `<div class="seg" role="group" aria-label="보기">${items.map(([v, label]) =>
  `<button data-action="mode" data-v="${v}" aria-pressed="${v === value}">${label}</button>`).join('')}</div>`;
