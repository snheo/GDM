// 제목줄 아래의 보기 고르기 (예: 요약 | 상세). 누르면 화면의 actions.mode 가 불려요. (세 번째 값으로 다른 이름을 줄 수 있어요)
// 아이콘으로 보일 때는 세 번째 값에 이름을 적어요 (읽어주기·길게 눌렀을 때)
export const segment = (items, value, action = 'mode') => `<div class="seg" role="group" aria-label="보기">${items.map(([v, label, name]) =>
  `<button data-action="${action}" data-v="${v}" aria-pressed="${v === value}"${name ? ` aria-label="${name}" title="${name}"` : ''}>${label}</button>`).join('')}</div>`;
