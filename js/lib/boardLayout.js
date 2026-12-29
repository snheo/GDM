// 보드게임 배치: 길(점 목록)을 부드러운 곡선으로 잇고, 질문 수만큼 칸을 그 위에 놓아요.
import { MAP, PAST_ROUTES, ROUTES, QUESTIONS, FINALE_PIECE } from '../aaday-board.js';

export const BOARD_W = 360;
export const BOARD_H = Math.round(MAP.h * BOARD_W / MAP.w);
const K = BOARD_W / MAP.w; // 그림 좌표 → 보드 좌표
const STEPS = 24; // 점과 점 사이를 나누는 수

// 점들을 지나는 곡선(Catmull-Rom)을 잘게 나눠요. s 는 처음부터의 거리, marks[i] 는 i 번째 점까지의 거리
function curve(points) {
  const p = points.map(([x, y]) => [x * K, y * K]);
  const line = [{ x: p[0][0], y: p[0][1], s: 0 }], marks = [0];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i - 1] || p[i], b = p[i], c = p[i + 1], d = p[i + 2] || c;
    for (let j = 1; j <= STEPS; j++) {
      const t = j / STEPS;
      const at = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
      const x = at(0), y = at(1), last = line.at(-1);
      line.push({ x, y, s: last.s + Math.hypot(x - last.x, y - last.y) });
    }
    marks.push(line.at(-1).s);
  }
  return { line, marks };
}

function pointAt(line, s) {
  const i = line.findIndex((q) => q.s >= s);
  if (i <= 0) return i === 0 ? line[0] : line.at(-1);
  const a = line[i - 1], b = line[i], t = (s - a.s) / (b.s - a.s || 1);
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, s };
}
// 곡선에서 거리 from ~ to 인 부분 [[x,y], …]
function slice(line, from, to) {
  const inside = line.filter((q) => q.s > from && q.s < to);
  return [pointAt(line, from), ...inside, pointAt(line, to)].map((q) => [q.x, q.y]);
}

const cells = [];
const trails = { bear: [], rabbit: [], pair: [] }; // trails[말][칸] = 그 칸까지 걸어가는 길
// section: 카드에 적는 제목의 구간
const add = (zone, mover, question, at, section, piece) => cells.push({ zone, mover, question, section, x: Math.round(at.x), y: Math.round(at.y), piece });

// ---- 과거: 곰돌이·토끼 번갈아 ----
const past = { bear: curve(PAST_ROUTES.bear), rabbit: curve(PAST_ROUTES.rabbit) };
const passed = { bear: 0, rabbit: 0 }; // 각자 지금까지 걸어온 거리
for (let n = 0; n < Math.max(QUESTIONS.bear.length, QUESTIONS.rabbit.length); n++) {
  for (const who of ['bear', 'rabbit']) {
    const q = QUESTIONS[who][n];
    if (!q) continue;
    const { line } = past[who], s = line.at(-1).s * (n + 1) / (QUESTIONS[who].length + 1);
    trails[who][cells.length] = slice(line, passed[who], s);
    add('past', who, q, pointAt(line, s), 'past');
    passed[who] = s;
  }
}
export const MEET = cells.length; // 이 칸부터는 둘이 함께 가요

// ---- 함께: 구간마다 그 길 위에 고르게 ----
const main = curve(ROUTES.flatMap(([, points]) => points));
let index = 0, walked = 0;
for (const [name, points] of ROUTES) {
  const from = main.marks[index], to = main.marks[index + points.length - 1];
  index += points.length;
  if (!name) continue;
  const list = QUESTIONS[name] || [];
  const zone = name === 'live' || name === 'wedding' ? name : 'future';
  list.forEach((q, i) => {
    // 첫 구간의 첫 칸은 만나는 곳. 구간에 칸이 하나뿐이면 가운데.
    const t = list.length === 1 ? (name === 'live' ? 0 : 0.5) : i / (list.length - 1);
    const s = from + (to - from) * t;
    if (cells.length > MEET) trails.pair[cells.length] = slice(main.line, walked, s);
    add(zone, 'both', q, pointAt(main.line, s), name, name);
    walked = s;
  });
}
cells.at(-1).piece = FINALE_PIECE; // 마지막 칸은 피날레 모습
// 만나는 칸까지는 각자 길의 끝부분을 걸어요
for (const who of ['bear', 'rabbit']) trails[who][MEET] = slice(past[who].line, passed[who], past[who].line.at(-1).s);

export const CELLS = cells;
export const TRAILS = trails;
export const START = { bear: [past.bear.line[0].x, past.bear.line[0].y], rabbit: [past.rabbit.line[0].x, past.rabbit.line[0].y] };

// 칸 크기: 질문이 많아져 가까워지면 작아져요
const gaps = cells.flatMap((c, i) => cells.slice(i + 1).map((d) => Math.hypot(c.x - d.x, c.y - d.y)));
export const CELL_SIZE = Math.round(Math.max(28, Math.min(48, Math.min(...gaps) - 6)));

const d = (pts) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('');
// 바닥에 깔리는 길 전체와, 지나가면 빛나는 칸 사이 조각
export const ROADS = [past.bear.line, past.rabbit.line, main.line].map((line) => d(line.map((q) => [q.x, q.y])));
export const SEGMENTS = Object.values(trails).flatMap((list) => list.map((pts, to) => (pts ? { to, d: d(pts) } : null)).filter(Boolean));
