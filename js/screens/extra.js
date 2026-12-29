// 때가 되면 나타나는 화면: 보드게임. 아래에서 위로 올라가며 칸마다 질문 카드를 보고 이야기해요.
// 맵·길·질문은 ../aaday-board.js, 칸 배치는 ../lib/boardLayout.js, 이름·한 줄 소개는 설정 'extra', 진행 상황은 설정 'extraGame' 에 저장해요(다음에 같은 칸에서 이어요).
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet } from '../ui.js';
import { extraOpen } from '../lib/extra.js';
import { getNow } from '../config.js';
import { esc } from '../utils.js';
import { MAP, WHO, TITLES } from '../aaday-board.js';
import { BOARD_W, BOARD_H, MEET, START, CELLS, TRAILS, ROADS, SEGMENTS, CELL_SIZE } from '../lib/boardLayout.js';

const LAST = CELLS.length - 1;
const PIECES = ['bear', 'rabbit', 'live', 'wedding', 'work', 'baby', 'old'];
const src = (name) => `img/game/${name}.webp`;
const other = (who) => (who === 'bear' ? 'rabbit' : 'bear');

// ---- 진행 상황 ----
const fresh = () => ({ v: 4, n: CELLS.length, step: -1, phase: 'board', word: '', date: '', hist: [] });
const load = () => { const saved = store.setting('extraGame'); return saved?.v === 4 && saved.n === CELLS.length ? structuredClone(saved) : fresh(); };
const save = () => store.setSetting('extraGame', structuredClone(g));
let g = fresh();
// 카드를 닫는 것은 그대로 저장만 해요
function keep(change) { g = { ...g, ...change }; return save(); }
// 말을 옮길 때는 되돌릴 수 있게, 바꾸기 전 모습을 쌓아 두고 저장해요 (되돌리기 한 번 = 한 칸 뒤로)
function commit(change) {
  const { hist, ...before } = g;
  g = { ...g, ...change, hist: [...hist, structuredClone(before)].slice(-90) };
  return save();
}

// ---- 화면 상태 ----
let root = null;      // .game 요소 (화면을 벗어나면 null)
let scale = 1;
let busy = false;     // 말이 움직이는 동안에는 버튼을 잠가요
let skipping = false; // 화면을 눌러 이번 움직임을 건너뛰는 중
let skippedAt = 0;
let zoomed = true;    // 마지막 화면에서 전체 길 보기
const running = new Set();
const waiting = new Set();
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (sel) => root?.querySelector(sel);

const sleep = (ms) => new Promise((resolve) => {
  if (skipping) { resolve(); return; }
  const done = () => { clearTimeout(t); waiting.delete(done); resolve(); };
  const t = setTimeout(done, ms);
  waiting.add(done);
});
// 움직임 하나를 보여줘요. 화면이 뒤에 가 있어도 멈추지 않게 끝나는 시각은 따로 재요.
function play(node, frames, options) {
  if (!node?.animate || skipping) return Promise.resolve();
  const a = node.animate(frames, options);
  running.add(a);
  return sleep((options.duration || 0) + (options.delay || 0)).then(() => { a.cancel(); running.delete(a); });
}
// 긴 움직임은 화면을 누르면 건너뛰어요
function skip() {
  if (!busy) return;
  skipping = true; skippedAt = Date.now();
  running.forEach((a) => { try { a.finish(); } catch { a.cancel(); } });
  [...waiting].forEach((done) => done());
}

// ---- 보드 그림: 맵 그림 위에 길을 깔아요 ----
function scenery() {
  const stars = [[40, 40], [118, 96], [262, 30], [330, 150], [60, 214], [196, 176], [300, 268], [28, 318]];
  return `<img class="g-bg" src="${MAP.src}" width="${BOARD_W}" height="${BOARD_H}" alt="" draggable="false">
    ${stars.map(([x, y], i) => `<i class="twinkle" style="left:${x}px;top:${y}px;animation-delay:${(i % 4) * 0.6}s"></i>`).join('')}
    <i class="house-glow"></i>`;
}

function paths() {
  return `<svg class="g-path" viewBox="0 0 ${BOARD_W} ${BOARD_H}" width="${BOARD_W}" height="${BOARD_H}" aria-hidden="true">
    ${ROADS.map((d) => `<path class="edge" d="${d}"/>`).join('')}${ROADS.map((d) => `<path class="road" d="${d}"/>`).join('')}
    ${ROADS.map((d) => `<path class="stones" d="${d}"/>`).join('')}${SEGMENTS.map((x) => `<path class="lit" data-to="${x.to}" d="${x.d}"/>`).join('')}</svg>`;
}

const piece = (id, name) => `<div class="pc pc-${id}" data-pc="${id}"><div class="pc-c"><div class="pc-in"><img src="${src(name)}" alt="" draggable="false"></div></div></div>`;

function board() {
  return `<div class="g-board" style="height:${BOARD_H}px;--cell:${CELL_SIZE}px">${scenery()}<div class="g-dark"></div>${paths()}
    ${CELLS.map((c, i) => `<div class="cell ${c.zone}" data-cell="${i}" style="left:${c.x}px;top:${c.y}px"><b class="num">${i + 1}</b></div>`).join('')}
    ${piece('bear', 'bear')}${piece('rabbit', 'rabbit')}${piece('pair', 'live')}<div class="g-fx" aria-hidden="true"></div></div>`;
}

// ---- 지금 상태대로 그리기 (움직임 없이) ----
function spot(who, step) { // 그 단계에서 말이 서 있는 곳
  if (step >= MEET) return [CELLS[step].x, CELLS[step].y];
  for (let i = step; i >= 0; i--) if (CELLS[i].mover === who) return [CELLS[i].x, CELLS[i].y];
  return START[who];
}
const put = (who, [x, y]) => { const el = $(`[data-pc="${who}"]`); if (el) { el.style.left = `${x}px`; el.style.top = `${y + 24}px`; } };
const pairName = (step) => CELLS[Math.max(step, MEET)].piece;
function wear(name) { const img = $('[data-pc="pair"] img'); if (img && !img.src.endsWith(src(name))) img.src = src(name); }

function lights(step) {
  root.querySelectorAll('[data-cell]').forEach((el) => { const i = Number(el.dataset.cell); el.classList.toggle('on', i <= step); el.classList.toggle('here', i === step); });
  root.querySelectorAll('[data-to]').forEach((el) => el.classList.toggle('on', Number(el.dataset.to) <= step));
  $('.house-glow')?.classList.toggle('on', step >= MEET);
  const future = CELLS.filter((c) => c.zone === 'future').length, seen = CELLS.filter((c, i) => c.zone === 'future' && i <= step).length;
  $('.g-dark').style.opacity = String(future ? (seen / future) * 0.45 : 0);
}

function draw() {
  const together = g.step >= MEET;
  for (const who of ['bear', 'rabbit']) { put(who, spot(who, g.step)); $(`[data-pc="${who}"]`).hidden = together; }
  const pair = $('[data-pc="pair"]');
  pair.hidden = !together;
  if (together) { put('pair', spot('pair', g.step)); wear(pairName(g.step)); }
  lights(g.step);
}

// ---- 처음에는 맵 맨 아래를 보여주고, 말이 화면 가운데쯤 올라오면 그때부터 따라가요 ----
function follow(y, smooth = true) {
  const view = $('.g-view');
  if (!view) return;
  const top = Math.max(0, Math.min(y * scale - view.clientHeight * 0.57, BOARD_H * scale - view.clientHeight));
  if (smooth && !calm()) view.scrollTo({ top, behavior: 'smooth' }); else view.scrollTop = top;
}
// 따로 갈 때는 두 말의 가운데를 봐요. 그래야 차례가 바뀌어도 화면이 내려갔다 올라갔다 하지 않아요.
const camY = (step) => (step >= MEET ? CELLS[step].y : (spot('bear', step)[1] + spot('rabbit', step)[1]) / 2);

function fit() {
  const view = $('.g-view');
  if (!view) return;
  const size = $('.g-size'), el = $('.g-board');
  const w = view.clientWidth || BOARD_W;
  if (g.phase === 'ending' && zoomed) {
    const card = ($('.g-end')?.offsetHeight || 0) + 12; // 아래 여백까지
    scale = Math.min((view.clientHeight - card) / BOARD_H, w / BOARD_W);
    size.style.width = `${w}px`; size.style.height = `${view.clientHeight}px`;
    el.style.transform = `translate(${(w - BOARD_W * scale) / 2}px,0) scale(${scale})`;
    view.scrollTop = 0;
    return;
  }
  scale = Math.min(w / BOARD_W, 1.4);
  size.style.width = `${BOARD_W * scale}px`; size.style.height = `${BOARD_H * scale}px`;
  el.style.transform = `scale(${scale})`;
}

// ---- 움직임 ----
function sparks(x, y, kind, count) {
  const fx = $('.g-fx');
  if (!fx || calm()) return Promise.resolve();
  const colors = ['#f26d8d', '#ffd45c', '#7fc8a9', '#8fb4ff', '#fff'];
  const all = Array.from({ length: count }, (_, i) => {
    const p = document.createElement('i');
    p.className = `spark ${kind}`; p.style.left = `${x}px`; p.style.top = `${y}px`;
    if (kind === 'heart') p.textContent = '♥';
    if (kind === 'confetti') p.style.background = colors[i % colors.length];
    fx.appendChild(p);
    const side = (i / count - 0.5) * (kind === 'confetti' ? 260 : kind === 'dust' ? 60 : 110);
    const frames = kind === 'dust'
      ? [{ transform: 'translate(-50%,-50%) scale(.4)', opacity: 0.8 }, { transform: `translate(calc(-50% + ${side}px),-90%) scale(1.5)`, opacity: 0 }]
      : kind === 'confetti'
        ? [{ transform: 'translate(-50%,-50%)', opacity: 1 }, { transform: `translate(${side * 0.6}px,${-110 - (i % 5) * 18}px) rotate(${i * 50}deg)`, opacity: 1, offset: 0.4 }, { transform: `translate(${side}px,${40 + (i % 4) * 20}px) rotate(${i * 130}deg)`, opacity: 0 }]
        : [{ transform: 'translate(-50%,0) scale(.3)', opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: `translate(calc(-50% + ${side}px),${-90 - (i % 3) * 24}px) scale(1.2)`, opacity: 0 }];
    return play(p, frames, { duration: kind === 'dust' ? 420 : kind === 'confetti' ? 1800 : 1300, delay: kind === 'heart' ? i * 90 : 0, easing: 'ease-out', fill: 'both' }).then(() => p.remove());
  });
  return Promise.all(all);
}

// 말 하나를 한 곳에서 다른 곳으로. kind: 'bear' 뒤뚱뒤뚱, 'rabbit' 높이 깡충, 'pair' 손잡고 폴짝
// trail 은 지나갈 길 [[x,y], …], end 를 주면 마지막에 거기에 서요
async function hop(who, trail, kind = who, duration, end) {
  const el = $(`[data-pc="${who}"]`);
  if (!el) return;
  const points = end ? [...trail.slice(0, -1), end] : trail;
  put(who, points.at(-1));
  const far = points.reduce((n, p, i) => n + (i ? Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) : 0), 0);
  const time = duration || { bear: 700, rabbit: 600, pair: 800 }[kind] * Math.min(1.7, Math.max(1, far / 110));
  if (calm()) { await play(el, [{ opacity: 0.2 }, { opacity: 1 }], { duration: 220 }); return; }
  const at = ([x, y]) => ({ left: `${x}px`, top: `${y + 24}px` });
  const body = {
    bear: [{ transform: 'none' }, { transform: 'translateY(-12px) rotate(-9deg)', offset: 0.25 }, { transform: 'rotate(0)', offset: 0.5 }, { transform: 'translateY(-12px) rotate(9deg)', offset: 0.75 }, { transform: 'scale(1.08,.9)', offset: 0.92 }, { transform: 'none' }],
    rabbit: [{ transform: 'none' }, { transform: 'scale(1.12,.84)', offset: 0.14 }, { transform: 'translateY(-52px) scale(.93,1.1)', offset: 0.55 }, { transform: 'scale(1.14,.84)', offset: 0.88 }, { transform: 'none' }],
    pair: [{ transform: 'none' }, { transform: 'scale(1.06,.93)', offset: 0.12 }, { transform: 'translateY(-30px)', offset: 0.5 }, { transform: 'scale(1.06,.93)', offset: 0.88 }, { transform: 'none' }],
  }[kind];
  await Promise.all([
    play(el, points.map(at), { duration: time, easing: 'ease-in-out' }),
    play(el.querySelector('.pc-in'), body, { duration: time }),
  ]);
}

const pop = () => play($('[data-pc="pair"] .pc-in'), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: calm() ? 200 : 500 });

async function travel(step) { // step 칸으로 가는 움직임
  const c = CELLS[step], to = [c.x, c.y];
  follow(camY(step));
  if (step < MEET) {
    const who = c.mover, still = other(who);
    play($(`[data-pc="${still}"] .pc-in`), [{ transform: 'none' }, { transform: `rotate(${still === 'bear' ? 8 : -8}deg)`, offset: 0.4 }, { transform: 'none' }], { duration: calm() ? 0 : 900 });
    await hop(who, TRAILS[who][step]);
    if (!root) return;
    await sparks(to[0], to[1] + 22, 'dust', 6);
    return;
  }
  if (step === MEET) { // 양쪽에서 달려와 만나요
    const left = [c.x - 34, c.y], right = [c.x + 34, c.y];
    await Promise.all([hop('bear', TRAILS.bear[step], 'bear', 900, left), hop('rabbit', TRAILS.rabbit[step], 'rabbit', 900, right)]);
    if (!root) return;
    $('[data-pc="bear"]').hidden = true; $('[data-pc="rabbit"]').hidden = true;
    put('pair', to); wear(c.piece); $('[data-pc="pair"]').hidden = false;
    lights(step);
    await Promise.all([pop(), sparks(c.x, c.y - 60, 'heart', 9), sleep(calm() ? 200 : 1600)]);
    return;
  }
  await hop('pair', TRAILS.pair[step]);
  if (!root) return;
  lights(step);
  if (pairName(step) !== pairName(step - 1)) {
    wear(c.piece);
    const party = c.zone === 'wedding';
    if (step === LAST) await Promise.all([pop(), sparks(c.x, c.y - 40, 'confetti', 44), sparks(c.x - 70, c.y - 90, 'confetti', 18), sparks(c.x + 70, c.y - 90, 'confetti', 18), sparks(c.x, c.y - 60, 'heart', 11)]);
    else await Promise.all([pop(), party ? sparks(c.x, c.y - 40, 'confetti', 34) : sparks(c.x, c.y - 60, 'heart', 5)]);
  } else {
    await sparks(c.x, c.y + 22, 'dust', 6);
  }
}

// ---- 아래쪽(상황 + 이동 버튼)과 질문 팝업 ----
function turnText() { // 둘이 따로 갈 때만 누구 차례인지 적어요
  if (g.phase === 'ending') return '';
  const c = CELLS[g.phase === 'card' ? g.step : g.step + 1];
  return c && c.mover !== 'both' ? `${WHO[c.mover][1]} 차례` : '';
}

// 마지막 칸은 피날레 카드: 결혼 차림의 둘, 금빛 테두리, 꽃잎
function cardHtml() {
  const c = CELLS[g.step], last = g.step === LAST;
  const head = last // 마지막 카드는 구간 제목 대신 피날레 머리말
    ? `<img class="g-final-img" src="${src(c.piece)}" alt=""><div class="g-final-tag">✨ 마지막 질문 ✨</div>`
    : `<div class="g-who">${esc(TITLES[c.section])}</div>`;
  const question = `${head}<div class="g-q">${esc(c.question)}</div>`;
  if (!last) return `${question}
    <button class="btn block" data-action="done">완료</button>`;
  return `${question}
    <form data-form="word" class="stack" style="gap:10px"><textarea class="inp" name="text" rows="2" maxlength="80" aria-label="마지막 질문의 답" placeholder="여기에 적어요" data-change="draft">${esc(g.word || '')}</textarea>
      <button class="btn block" type="submit">완료</button></form>`;
}
const petals = () => Array.from({ length: 22 }, (_, i) => `<i style="left:${(i * 41) % 100}%;animation-delay:-${(i * 0.37) % 5}s;animation-duration:${4 + (i % 4)}s">${['🌸', '✨', '💛', '🤍'][i % 4]}</i>`).join('');

function panel() {
  if (!root) return;
  const ending = g.phase === 'ending';
  $('[data-action="undo"]').disabled = busy || !g.hist.length;
  $('[data-action="restart"]').disabled = busy;
  $('.g-turn').textContent = turnText();
  $('[data-action="go"]').disabled = busy || g.phase !== 'board';

  const pop = $('.g-pop'), open = g.phase === 'card' && !busy;
  pop.hidden = !open;
  $('.g-card').innerHTML = open ? cardHtml() : '';
  const finale = open && g.step === LAST;
  pop.classList.toggle('finale', finale);
  $('.g-rain').innerHTML = finale ? petals() : '';

  const end = $('.g-end');
  end.hidden = !ending;
  end.classList.toggle('mini', !zoomed);
  const answer = g.word ? `<div class="g-answer"><div class="tiny muted">${esc(CELLS[LAST].question)}</div><div class="g-sentence">“${esc(g.word)}”</div></div>` : '';
  end.innerHTML = !ending ? '' : `<div class="g-end-text"><img src="${src(CELLS[LAST].piece)}" alt=""><div><div class="g-sentence">${esc(extraOpen()?.slogan || '')}</div><div class="tiny muted num">${esc(g.date.replaceAll('-', '.'))}</div></div></div>${answer}
    <button class="btn line block sm" data-action="zoom">${zoomed ? '길 크게 보기' : '전체 길 보기'}</button>`;
}

const flip = () => { if (!calm() && !$('.g-pop')?.hidden) play($('.g-card'), [{ transform: 'perspective(700px) rotateX(-70deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' }); };

function show(smooth = true) {
  panel(); fit();
  if (g.phase !== 'ending') follow(camY(g.step), smooth);
  else if (!zoomed) follow(CELLS[LAST].y, false);
}

async function ending() {
  busy = false; zoomed = false; show(false); // 먼저 도착한 곳을 보여주고
  const view = $('.g-view'), el = $('.g-board');
  const from = `translate(0px,${-view.scrollTop}px) scale(${scale})`;
  skipping = false; busy = true; zoomed = true; panel(); fit();
  if (!calm()) {
    sparks(CELLS[LAST].x, CELLS[LAST].y - 70, 'heart', 7);
    await play(el, [{ transform: from }, { transform: el.style.transform }], { duration: 4000, easing: 'ease-in-out' });
  }
  skipping = false;
  if (!root) return;
  busy = false; panel(); fit();
}

// 버튼을 잠그고 움직임을 보여준 뒤 다시 풀어요
async function moving(work) {
  const here = root;
  busy = true; panel();
  skipping = false;
  await work();
  skipping = false;
  if (root !== here) return;
  busy = false; draw(); show(); flip();
}

const ready = () => root && !busy && Date.now() - skippedAt > 400; // 건너뛰려고 누른 것이 다음 버튼까지 누르지 않게

// 판을 끌어서 옮겨요 (손가락은 화면 스크롤 그대로, 마우스는 직접 옮겨요). 끌지 않고 톡 누르면 움직임을 건너뛰어요.
function dragToScroll(view) {
  let drag = null;
  view.addEventListener('pointerdown', (e) => {
    drag = { y: e.clientY, top: view.scrollTop, mouse: e.pointerType === 'mouse', moved: false };
    if (drag.mouse) { e.preventDefault(); view.setPointerCapture?.(e.pointerId); }
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dy = e.clientY - drag.y;
    if (Math.abs(dy) > 6) drag.moved = true;
    if (drag.mouse && drag.moved) { view.scrollTop = drag.top - dy; view.classList.add('dragging'); }
  });
  const end = (e) => {
    if (drag && !drag.moved && e.type === 'pointerup') skip();
    drag = null; view.classList.remove('dragging');
  };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);
}

let onResize = null;

export default {
  id: 'extra', tab: 'more',

  async render() {
    const x = extraOpen();
    if (!x) return '';
    const tool = (action, icon, name) => `<button class="hbtn" data-action="${action}" aria-label="${name}" title="${name}">${ic(icon, 'sm')}</button>`;
    return `<div class="game">${header(esc(x.slogan), { back: extraOpen() ? 'home' : 'settings', right: tool('undo', 'undo', '되돌리기') + tool('restart', 'sync', '처음부터') })}
      <div class="g-stage"><div class="g-view"><div class="g-size">${board()}</div></div><div class="g-end" hidden></div></div>
      <div class="g-bottom"><div class="g-turn" aria-live="polite"></div><button class="btn block g-go" data-action="go">이동</button></div>
      <div class="g-pop" hidden><div class="g-rain" aria-hidden="true"></div><div class="g-card" role="dialog" aria-modal="true" aria-label="질문"></div></div></div>`;
  },

  mount(el) {
    root = el.querySelector('.game');
    if (!root) return;
    el.classList.add('full');
    g = load(); busy = false; skipping = false; zoomed = true;
    if (g.phase === 'start') g.phase = 'board';
    [MAP.src, ...PIECES.map(src)].forEach((url) => { new Image().src = url; });
    dragToScroll($('.g-view'));
    draw(); show(false);
    onResize = () => { fit(); if (g.phase !== 'ending') follow(camY(g.step), false); };
    window.addEventListener('resize', onResize);
  },

  unmount() {
    skip();
    root = null; busy = false;
    window.removeEventListener('resize', onResize);
    document.getElementById('screen').classList.remove('full');
  },

  actions: {
    async go() {
      if (!ready() || g.phase !== 'board') return;
      const step = g.step + 1;
      await commit({ step, phase: 'card' }); // 움직이다 닫아도 도착한 것으로 열려요
      await moving(() => travel(step));
    },
    async done() {
      if (!ready() || g.phase !== 'card') return;
      await keep({ phase: 'board' }); show();
    },
    async undo() {
      if (!ready() || !g.hist.length) return;
      const hist = g.hist.slice(0, -1);
      g = { ...structuredClone(g.hist.at(-1)), hist };
      if (g.phase === 'start') g.phase = 'board';
      await save(); zoomed = true; draw(); show();
    },
    restart() {
      if (!ready()) return;
      sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">처음부터 다시 할까요?</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
        <div class="small muted">지금까지의 말 위치와 적은 글이 지워져요.</div>
        <button class="btn danger block" data-action="yes" style="margin-top:12px">처음부터</button>
        <button class="btn line block" data-action="close" style="margin-top:8px">취소</button>`, {
        actions: { async yes() { sheet.close(); g = fresh(); await save(); zoomed = true; if (root) { draw(); show(false); } } },
      });
    },
    zoom() { if (!ready()) return; zoomed = !zoomed; panel(); fit(); if (!zoomed) follow(CELLS[LAST].y, false); },
  },

  changes: {
    async draft(el) { g.word = el.value; await save(); }, // 적다가 나가도 남게
  },

  forms: {
    async word(form) { // 마지막 칸: 답을 적고 완료하면 끝 화면
      if (!ready() || g.phase !== 'card') return;
      const text = new FormData(form).get('text').trim();
      if (!text) { form.querySelector('textarea').focus(); return; }
      await commit({ phase: 'ending', word: text, date: getNow().date });
      await ending();
    },
  },
};
