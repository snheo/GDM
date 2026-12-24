// 가로로 넘기는 칩 막대(날짜 선택 등)의 위치를 기억해요.
// 화면을 다시 그리면 막대가 처음으로 돌아가므로, 그린 직후에 원래 위치로 되돌려요.
const saved = new Map(); // 막대 이름 → 가로 스크롤 위치

export function keepChipPosition(bar, name) {
  if (!bar) return;
  bar.scrollLeft = saved.get(name) || 0;

  // 선택한 칩이 화면 밖이면(처음 들어왔을 때 등) 보이도록 가운데로 옮겨요. 세로 스크롤은 건드리지 않아요.
  const chip = bar.querySelector('[aria-current="true"]');
  if (chip) {
    const b = bar.getBoundingClientRect(), c = chip.getBoundingClientRect();
    if (c.left < b.left || c.right > b.right) bar.scrollLeft += c.left - b.left - (b.width - c.width) / 2;
  }

  saved.set(name, bar.scrollLeft);
  bar.addEventListener('scroll', () => saved.set(name, bar.scrollLeft), { passive: true });
}
