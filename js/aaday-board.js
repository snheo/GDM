// AA-Day 보드게임의 칸과 질문. 좌표는 360 × 1820 보드의 왼쪽 위가 (0,0) 이에요.
// 질문을 바꾸려면 여기만 고치면 돼요. (first: 그 칸에서 먼저 답하는 사람)
export const BOARD_W = 360;
export const BOARD_H = 1820;

export const START = { bear: [45, 1720], rabbit: [315, 1720] };
export const WHO = { bear: ['🐻', '곰돌이'], rabbit: ['🐰', '토끼'] };
export const ZONES = { past: '과거 · 각자의 길', live: '동거', wedding: '결혼', future: '미래' };

// piece: 그 칸에 도착했을 때 보이는 말 그림 (img/game/<이름>.webp). 과거 칸은 곰돌이·토끼가 따로 다녀요.
const cell = (id, zone, mover, first, x, y, question, spare, piece) => ({ id, zone, mover, first, x, y, question, spare, piece });

export const CELLS = [
  cell('bear1', 'past', 'bear', 'bear', 55, 1620, '아내를 처음 봤을 때 솔직히 어땠어?', '첫 만남에서 제일 기억나는 장면은?'),
  cell('rabbit1', 'past', 'rabbit', 'rabbit', 305, 1620, '남편의 첫인상, 지금과 뭐가 제일 달라?', '처음 연락을 주고받을 때 어떤 기분이었어?'),
  cell('bear2', 'past', 'bear', 'bear', 70, 1520, '"이 사람 좋아한다"고 깨달은 순간은?', '잘 보이려고 몰래 했던 노력은?'),
  cell('rabbit2', 'past', 'rabbit', 'rabbit', 290, 1520, '언제 마음이 확 넘어왔어?', '사귀기 전에 고민했던 것은?'),
  cell('bear3', 'past', 'bear', 'bear', 95, 1420, '연애 때로 하루만 돌아간다면 어느 날?', '가장 많이 웃었던 데이트는?'),
  cell('rabbit3', 'past', 'rabbit', 'rabbit', 265, 1420, '지금도 가끔 떠오르는 데이트는?', '받은 것 중 제일 감동한 것은?'),
  cell('bear4', 'past', 'bear', 'bear', 125, 1320, '연애하면서 가장 힘들었던 때와 버틴 힘은?', '그때 못 한 사과가 있다면?'),
  cell('rabbit4', 'past', 'rabbit', 'rabbit', 235, 1320, '말 못 했지만 정말 고마웠던 일은?', '나를 만나고 달라진 점은?'),
  cell('live1', 'live', 'both', 'bear', 180, 1220, '같이 산 첫날, 어떤 기분이었어?', '같이 살자고 마음먹은 이유는?', 'live'),
  cell('live2', 'live', 'both', 'rabbit', 150, 1120, '같이 살아 보고 제일 놀란 서로의 습관은?', '귀여운 습관과 고쳤으면 하는 습관은?', 'live'),
  cell('live3', 'live', 'both', 'bear', 180, 1020, '우리 집에서 가장 행복한 시간은 언제야?', '집안일, 지금 방식 괜찮아?', 'live'),
  cell('wed1', 'wedding', 'both', 'rabbit', 210, 920, '"이 사람과 결혼하겠다" 싶었던 순간은?', '결혼 전날 밤, 무슨 생각을 했어?', 'wedding'),
  cell('wed2', 'wedding', 'both', 'bear', 180, 820, '준비하면서 힘들었던 것과 고마웠던 것은?', '다시 준비한다면 바꾸고 싶은 것은?', 'wedding'),
  cell('wed3', 'wedding', 'both', 'rabbit', 150, 720, '결혼식에서 가장 기억에 남는 장면은?', '입장할 때 무슨 생각을 했어?', 'wedding'),
  cell('future1', 'future', 'both', 'bear', 180, 620, '어떤 평일 저녁이면 행복할까?', '혼자만의 시간은 얼마나 필요해?', 'work'),
  cell('future2', 'future', 'both', 'rabbit', 215, 520, '다투거나 지칠 때 꼭 지킬 약속은?', '내가 힘들 때 어떻게 해 주면 좋겠어?', 'work'),
  cell('future3', 'future', 'both', 'bear', 180, 420, '돈은 어떻게 쓰고, 뭘 위해 모을까?', '얼마부터는 꼭 상의할까?', 'work'),
  cell('future4', 'future', 'both', 'rabbit', 145, 320, '아이와 가족에 대해 어떻게 생각해?', '양가와는 어떻게 지내고 싶어?', 'baby'),
  cell('future5', 'future', 'both', 'bear', 180, 220, '5년 뒤 우리는 어디서 어떻게 살까?', '어떤 노부부가 되고 싶어?', 'old'),
  cell('future6', 'future', 'both', 'both', 180, 120, '"우리가 함께하는 우리의 삶"을 한 문장으로 한다면?', null, 'old'),
];
