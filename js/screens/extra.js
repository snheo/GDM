// 때가 되면 나타나는 화면: 보드게임. 아래에서 위로 올라가며 칸마다 질문 카드를 보고 이야기해요.
// 칸과 질문은 ../aaday-board.js, 이름·한 줄 소개는 설정 'extra', 진행 상황은 설정 'extraGame' 에 저장해요(다음에 같은 칸에서 이어요).
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet } from '../ui.js';
import { extraOpen, extraView } from '../lib/extra.js';
import { getNow } from '../config.js';
import { esc } from '../utils.js';
import { BOARD_W, BOARD_H, START, WHO, ZONES, CELLS } from '../aaday-board.js';

const MEET = CELLS.findIndex((c) => c.mover === 'both'); // 이 칸부터는 둘이 함께 가요
const LAST = CELLS.length - 1;
const PIECES = ['bear', 'rabbit', 'live', 'wedding', 'work', 'baby', 'old'];
const src = (name) => `img/game/${name}.webp`;
const other = (who) => (who === 'bear' ? 'rabbit' : 'bear');
const label = (who) => `${WHO[who][0]} ${WHO[who][1]}`;

// ---- 진행 상황 ----
const fresh = () => ({ v: 1, step: -1, phase: 'board', swapped: [], left: { bear: 2, rabbit: 2 }, sentence: '', date: '', hist: [] });
const load = () => { const saved = store.setting('extraGame'); return saved?.v === 1 ? structuredClone(saved) : fresh(); };
const save = () => store.setSetting('extraGame', structuredClone(g));
let g = fresh();
// 카드를 닫거나 질문을 바꾸는 것은 그대로 저장만 해요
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

// ---- 보드 그림 ----
function scenery() {
  const tree = (x, y, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-3" y="10" width="6" height="14" rx="2" fill="#9a7654"/><path d="M0-22 15 4H-15z" fill="#6ea676"/><path d="M0-10 18 14H-18z" fill="#5c9466"/></g>`;
  const flower = (x, y, c) => `<g transform="translate(${x} ${y})"><path d="M0 4v14" stroke="#6ea676" stroke-width="2"/>${[0, 72, 144, 216, 288].map((r) => `<ellipse cx="0" cy="-6" rx="4" ry="6" fill="${c}" transform="rotate(${r})"/>`).join('')}<circle r="3.5" fill="#ffd45c"/></g>`;
  const star = (x, y, r) => `<circle class="star" cx="${x}" cy="${y}" r="${r}" fill="#fff6c9" style="animation-delay:${(x % 7) / 3}s"/>`;
  return `<svg class="g-bg" viewBox="0 0 ${BOARD_W} ${BOARD_H}" width="${BOARD_W}" height="${BOARD_H}" aria-hidden="true">
    <defs><linearGradient id="g-sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b1f47"/><stop offset=".14" stop-color="#4a4380"/><stop offset=".25" stop-color="#c58aa0"/><stop offset=".33" stop-color="#f8c6a0"/>
      <stop offset=".42" stop-color="#fbdfe4"/><stop offset=".53" stop-color="#fbe7d3"/><stop offset=".66" stop-color="#f7ecd2"/><stop offset=".74" stop-color="#dcefcd"/><stop offset="1" stop-color="#c6e3bb"/></linearGradient></defs>
    <rect width="${BOARD_W}" height="${BOARD_H}" fill="url(#g-sky)"/>
    ${[[30, 40, 1.8], [82, 90, 1.2], [128, 30, 1.5], [250, 52, 1.3], [320, 30, 2], [338, 110, 1.2], [42, 170, 1.4], [296, 180, 1.7], [66, 250, 1.1], [330, 260, 1.4], [22, 330, 1.2], [280, 340, 1], [100, 110, 1], [262, 130, 1]].map((s) => star(...s)).join('')}
    <circle cx="288" cy="88" r="22" fill="#fff3bd"/><circle cx="279" cy="82" r="19" fill="#2c2a5e"/>
    <path d="M0 960Q90 900 190 945T360 915V1000H0z" fill="#f3cdd5" opacity=".75"/>
    <g transform="translate(52 800)"><path d="M-30 40V-2L0-28 30-2v42z" fill="#fffaf5" stroke="#d99aa6" stroke-width="2"/><path d="M-9 40V18a9 9 0 0 1 18 0v22z" fill="#d99aa6"/><path d="M0-28v-16M-6-38H6" stroke="#d99aa6" stroke-width="3"/></g>
    <g transform="translate(305 815)"><path d="M-34 64V8a34 34 0 0 1 68 0v56" fill="none" stroke="#7fae7a" stroke-width="7"/>${[[-34, 40], [-34, 8], [-22, -18], [0, -27], [22, -18], [34, 8], [34, 40]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="9" fill="${i % 2 ? '#fff' : '#f29cb0'}"/><circle cx="${x}" cy="${y}" r="3" fill="#ffd45c"/>`).join('')}</g>
    <g class="house" transform="translate(300 1105)"><path d="M-40 4 0-34 40 4" fill="#d9785f"/><rect x="-32" y="2" width="64" height="48" fill="#fff6e6" stroke="#d9785f" stroke-width="2"/><rect class="win" x="-22" y="14" width="16" height="15" rx="2"/><rect class="win" x="8" y="14" width="16" height="15" rx="2"/><rect x="-6" y="32" width="12" height="18" fill="#b98a68"/></g>
    ${tree(48, 1075, 1.1)}${tree(22, 1110, .8)}
    <path d="M0 1275Q120 1240 200 1272T360 1262V1300H0z" fill="#e7f0c9"/>
    ${[[20, 1300, 1.1], [34, 1420, .9], [22, 1520, 1.2], [128, 1480, .8], [20, 1640, 1], [118, 1590, .9], [136, 1700, 1.2], [96, 1762, 1], [20, 1775, 1.1], [150, 1795, .8]].map((t) => tree(...t)).join('')}
    ${[[340, 1300, '#f29cb0'], [316, 1430, '#fff'], [344, 1510, '#c9a7ef'], [232, 1480, '#f29cb0'], [338, 1590, '#ffb56b'], [246, 1590, '#fff'], [224, 1700, '#f29cb0'], [262, 1765, '#c9a7ef'], [344, 1740, '#fff'], [202, 1790, '#ffb56b'], [352, 1660, '#f29cb0']].map((f) => flower(...f)).join('')}
  </svg>`;
}

function paths() {
  const seg = (a, b, to) => `<line data-to="${to}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;
  const out = [];
  for (const who of ['bear', 'rabbit']) {
    let from = START[who];
    CELLS.forEach((c, i) => { if (i <= MEET && (c.mover === who || i === MEET)) { out.push(seg(from, [c.x, c.y], i)); from = [c.x, c.y]; } });
  }
  for (let i = MEET + 1; i <= LAST; i++) out.push(seg([CELLS[i - 1].x, CELLS[i - 1].y], [CELLS[i].x, CELLS[i].y], i));
  return `<svg class="g-path" viewBox="0 0 ${BOARD_W} ${BOARD_H}" width="${BOARD_W}" height="${BOARD_H}" aria-hidden="true">${out.join('')}</svg>`;
}

const piece = (id, name) => `<div class="pc pc-${id}" data-pc="${id}"><div class="pc-c"><div class="pc-in"><img src="${src(name)}" alt="" draggable="false"></div></div></div>`;

function board() {
  const lamps = CELLS.map((c, i) => c.zone !== 'future' ? '' : `<i class="lamp" data-lamp="${i}" style="left:${c.x + (i % 2 ? -66 : 66)}px;top:${c.y}px"></i>`).join('');
  return `<div class="g-board">${scenery()}<div class="g-dark"></div>${paths()}
    ${CELLS.map((c, i) => `<div class="cell" data-cell="${i}" style="left:${c.x}px;top:${c.y}px"><b class="num">${i + 1}</b></div>`).join('')}
    ${lamps}${piece('bear', 'bear')}${piece('rabbit', 'rabbit')}${piece('pair', 'live')}<div class="g-fx" aria-hidden="true"></div></div>`;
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
  root.querySelectorAll('[data-lamp]').forEach((el) => el.classList.toggle('on', Number(el.dataset.lamp) <= step));
  $('.house')?.classList.toggle('lit', step >= MEET);
  const future = CELLS.filter((c, i) => c.zone === 'future' && i <= step).length;
  $('.g-dark').style.opacity = String(future * 0.075);
}

function draw() {
  const together = g.step >= MEET;
  for (const who of ['bear', 'rabbit']) { put(who, spot(who, g.step)); $(`[data-pc="${who}"]`).hidden = together; }
  const pair = $('[data-pc="pair"]');
  pair.hidden = !together;
  if (together) { put('pair', spot('pair', g.step)); wear(pairName(g.step)); }
  lights(g.step);
}

// ---- 화면이 말을 따라가요 (말이 아래에서 1/3 높이쯤) ----
function follow(y, smooth = true) {
  const low = g.phase === 'card' ? 0.84 : 0.66; // 카드가 떠 있으면 말을 아래쪽에 두어 가리지 않게
  const view = $('.g-view');
  if (!view) return;
  const top = Math.max(0, Math.min(y * scale - view.clientHeight * low, BOARD_H * scale - view.clientHeight));
  if (smooth && !calm()) view.scrollTo({ top, behavior: 'smooth' }); else view.scrollTop = top;
}
function nextY() { // 지금 보여줄 높이: 카드는 그 칸, 이동 전에는 다음에 갈 말이 있는 곳
  if (g.phase !== 'board' || g.step >= MEET - 1 || g.step < 0) return g.step < 0 ? START.bear[1] : CELLS[g.step].y;
  return spot(CELLS[g.step + 1].mover, g.step)[1];
}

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
async function hop(who, from, to, kind = who, duration) {
  const el = $(`[data-pc="${who}"]`);
  if (!el) return;
  put(who, to);
  const time = duration || { bear: 700, rabbit: 600, pair: 800 }[kind];
  if (calm()) { await play(el, [{ opacity: 0.2 }, { opacity: 1 }], { duration: 220 }); return; }
  const at = ([x, y]) => ({ left: `${x}px`, top: `${y + 24}px` });
  const body = {
    bear: [{ transform: 'none' }, { transform: 'translateY(-12px) rotate(-9deg)', offset: 0.25 }, { transform: 'rotate(0)', offset: 0.5 }, { transform: 'translateY(-12px) rotate(9deg)', offset: 0.75 }, { transform: 'scale(1.08,.9)', offset: 0.92 }, { transform: 'none' }],
    rabbit: [{ transform: 'none' }, { transform: 'scale(1.12,.84)', offset: 0.14 }, { transform: 'translateY(-52px) scale(.93,1.1)', offset: 0.55 }, { transform: 'scale(1.14,.84)', offset: 0.88 }, { transform: 'none' }],
    pair: [{ transform: 'none' }, { transform: 'scale(1.06,.93)', offset: 0.12 }, { transform: 'translateY(-30px)', offset: 0.5 }, { transform: 'scale(1.06,.93)', offset: 0.88 }, { transform: 'none' }],
  }[kind];
  await Promise.all([
    play(el, [at(from), at(to)], { duration: time, easing: 'ease-in-out' }),
    play(el.querySelector('.pc-in'), body, { duration: time }),
  ]);
}

const pop = () => play($('[data-pc="pair"] .pc-in'), [{ transform: 'scale(.4)', opacity: 0 }, { transform: 'scale(1.14)', opacity: 1, offset: 0.7 }, { transform: 'none' }], { duration: calm() ? 200 : 500 });

async function travel(step) { // step 칸으로 가는 움직임
  const c = CELLS[step], to = [c.x, c.y];
  follow(c.y);
  if (step < MEET) {
    const who = c.mover, still = other(who);
    play($(`[data-pc="${still}"] .pc-in`), [{ transform: 'none' }, { transform: `rotate(${still === 'bear' ? 8 : -8}deg)`, offset: 0.4 }, { transform: 'none' }], { duration: calm() ? 0 : 900 });
    await hop(who, spot(who, step - 1), to);
    if (!root) return;
    await sparks(to[0], to[1] + 22, 'dust', 6);
    return;
  }
  if (step === MEET) { // 양쪽에서 달려와 만나요
    const left = [c.x - 34, c.y], right = [c.x + 34, c.y];
    await Promise.all([hop('bear', spot('bear', step - 1), left, 'bear', 900), hop('rabbit', spot('rabbit', step - 1), right, 'rabbit', 900)]);
    if (!root) return;
    $('[data-pc="bear"]').hidden = true; $('[data-pc="rabbit"]').hidden = true;
    put('pair', to); wear(c.piece); $('[data-pc="pair"]').hidden = false;
    lights(step);
    await Promise.all([pop(), sparks(c.x, c.y - 60, 'heart', 9), sleep(calm() ? 200 : 1600)]);
    return;
  }
  await hop('pair', spot('pair', step - 1), to);
  if (!root) return;
  lights(step);
  if (pairName(step) !== pairName(step - 1)) {
    wear(c.piece);
    const party = c.zone === 'wedding';
    await Promise.all([pop(), party ? sparks(c.x, c.y - 40, 'confetti', 34) : sparks(c.x, c.y - 60, 'heart', 5)]);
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

function cardHtml() {
  const c = CELLS[g.step], swapped = g.swapped.includes(g.step);
  const question = `<div class="g-q">${esc(swapped ? c.spare : c.question)}</div>`;
  if (c.first === 'both') return `<div class="g-who">🐻🐰 함께</div>${question}
    <form data-form="sentence" class="stack" style="gap:10px"><textarea class="inp" name="text" rows="2" maxlength="80" aria-label="우리의 한 문장" placeholder="둘이 정한 한 문장을 적어요" data-change="draft">${esc(g.sentence)}</textarea>
      <button class="btn block" type="submit">완료</button></form>`;
  return `<div class="g-who">${label(c.first)} 먼저</div>${question}
    <button class="btn block" data-action="done">완료</button>
    ${!swapped && c.spare ? `<button class="btn line block sm" data-action="swap" ${g.left[c.first] ? '' : 'disabled'}>질문 바꾸기 (${g.left[c.first]}번 남음)</button>` : ''}`;
}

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

  const end = $('.g-end');
  end.hidden = !ending;
  end.classList.toggle('mini', !zoomed);
  end.innerHTML = !ending ? '' : `<div class="g-end-text"><img src="${src('old')}" alt=""><div><div class="g-sentence">“${esc(g.sentence)}”</div><div class="tiny muted num">${esc(g.date.replaceAll('-', '.'))}</div></div></div>
    <button class="btn line block sm" data-action="zoom">${zoomed ? '길 크게 보기' : '전체 길 보기'}</button>`;
}

const flip = () => { if (!calm() && !$('.g-pop')?.hidden) play($('.g-card'), [{ transform: 'perspective(700px) rotateX(-70deg)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, easing: 'ease-out' }); };

function show(smooth = true) {
  panel(); fit();
  if (g.phase !== 'ending') follow(nextY(), smooth);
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
    const x = extraView();
    if (!x) return '';
    const tool = (action, icon, name) => `<button class="hbtn" data-action="${action}" aria-label="${name}" title="${name}">${ic(icon, 'sm')}</button>`;
    return `<div class="game">${header(esc(x.slogan), { back: extraOpen() ? 'home' : 'settings', right: tool('undo', 'undo', '되돌리기') + tool('restart', 'sync', '처음부터') })}
      <div class="g-stage"><div class="g-view"><div class="g-size">${board()}</div></div><div class="g-end" hidden></div></div>
      <div class="g-bottom"><div class="g-turn" aria-live="polite"></div><button class="btn block g-go" data-action="go">이동</button></div>
      <div class="g-pop" hidden><div class="g-card" role="dialog" aria-modal="true" aria-label="질문"></div></div></div>`;
  },

  mount(el) {
    root = el.querySelector('.game');
    if (!root) return;
    el.classList.add('full');
    g = load(); busy = false; skipping = false; zoomed = true;
    if (g.phase === 'start') g.phase = 'board';
    PIECES.forEach((name) => { new Image().src = src(name); });
    dragToScroll($('.g-view'));
    draw(); show(false);
    onResize = () => { fit(); if (g.phase !== 'ending') follow(nextY(), false); };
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
    async done() { if (!ready() || g.phase !== 'card') return; await keep({ phase: 'board' }); show(); },
    async swap() {
      if (!ready()) return;
      const who = CELLS[g.step].first;
      if (!g.left[who] || g.swapped.includes(g.step)) return;
      await keep({ swapped: [...g.swapped, g.step], left: { ...g.left, [who]: g.left[who] - 1 } });
      show(false); flip();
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
        <div class="small muted">지금까지의 말 위치, 바꾼 질문, 적은 문장이 지워져요.</div>
        <button class="btn danger block" data-action="yes" style="margin-top:12px">처음부터</button>
        <button class="btn line block" data-action="close" style="margin-top:8px">취소</button>`, {
        actions: { async yes() { sheet.close(); g = fresh(); await save(); zoomed = true; if (root) { draw(); show(false); } } },
      });
    },
    zoom() { if (!ready()) return; zoomed = !zoomed; panel(); fit(); if (!zoomed) follow(CELLS[LAST].y, false); },
  },

  changes: {
    async draft(el) { g.sentence = el.value; await save(); }, // 적다가 나가도 남게
  },

  forms: {
    async sentence(form) {
      if (!ready()) return;
      const text = new FormData(form).get('text').trim();
      if (!text) { form.querySelector('textarea').focus(); return; }
      await commit({ phase: 'ending', sentence: text, date: getNow().date });
      await ending();
    },
  },
};
