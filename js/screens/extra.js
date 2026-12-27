// 때가 되면 나타나는 화면: 위에 그림(누르면 크게), 이야기 주제, 함께 정한 것 목록.
// 글과 그림은 모두 데이터(설정 'extra')에서 읽고, 적은 답은 설정 'extraNotes' 에 따로 저장해요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { showPicture } from '../components/splash.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { extraOpen } from '../lib/extra.js';
import { esc, formValues } from '../utils.js';

const notes = () => { const n = store.setting('extraNotes'); return { answers: { ...(n?.answers || {}) }, list: [...(n?.list || [])] }; };
const save = (n) => store.setSetting('extraNotes', n);
const answered = (topic, n) => topic.q.filter((_, i) => n.answers[`${topic.id}.${i}`]?.trim()).length;

function openTopic(id) {
  const topic = extraOpen()?.topics.find((t) => t.id === id);
  if (!topic) return;
  const n = notes();
  let timer;
  sheet.open(`<div class="row sp"><b style="font-size:16px">${esc(topic.title)}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="tiny muted" style="margin-bottom:10px">${esc(topic.sub)} · 적는 대로 저장돼요</div>
    <form data-form="answers" class="stack" style="gap:12px">${topic.q.map((q, i) => `<div class="field"><label class="lbl" for="xq${i}">${esc(q)}</label><textarea class="inp" id="xq${i}" name="q${i}" data-key="${topic.id}.${i}" placeholder="이야기한 것을 적어요">${esc(n.answers[`${topic.id}.${i}`] || '')}</textarea></div>`).join('')}
      <button class="btn block" type="submit">다 이야기했어요</button></form>`, {
    mount(el) { // 늦은 밤에 뒤로가기를 눌러도 적은 것이 남게, 칠 때마다 저장해요
      el.querySelector('form').addEventListener('input', (e) => {
        if (!e.target.dataset.key) return;
        n.answers[e.target.dataset.key] = e.target.value;
        save({ answers: { ...n.answers }, list: notes().list });
        clearTimeout(timer); timer = setTimeout(() => nav.rerender(), 600); // 뒤의 화면 숫자는 잠깐 쉬었을 때 고쳐요
      });
    },
    forms: { answers() { sheet.close(); nav.rerender(); } },
  });
}

export default {
  id: 'extra', tab: 'more',

  async render() {
    const x = extraOpen();
    if (!x) return '';
    const n = notes();
    return `${header(esc(x.name))}<div class="stack">
      <button class="xpic" data-action="zoom" aria-label="그림 크게 보기"><img src="${x.image}" alt="${esc(x.slogan)}"></button>
      <div class="xslogan"><b>${esc(x.slogan)}</b><div class="small muted">${esc(x.intro)}</div></div>
      <section class="card flist">${x.topics.map((t, i) => { const done = answered(t, n);
        return `<div class="frow" role="button" tabindex="0" data-action="topic" data-id="${t.id}"><span class="ficon ${done === t.q.length ? 'full' : 'dir'}">${done === t.q.length ? ic('tick') : `<b class="num">${i + 1}</b>`}</span>
          <span class="grow"><b>${esc(t.title)}</b><span class="tiny muted">${esc(t.sub)}</span></span><span class="tiny muted num">${done}/${t.q.length}</span>${ic('chev', 'sm')}</div>`; }).join('')}</section>
      <section class="card"><b>${esc(x.listTitle)}</b>
        ${n.list.map((text, i) => `<div class="row xline"><span class="grow">${i + 1}. ${esc(text)}</span><button class="xbtn" data-action="remove" data-i="${i}" aria-label="삭제">${ic('x', 'sm')}</button></div>`).join('')}
        <form data-form="add" class="row" style="gap:8px;margin-top:10px"><input class="inp grow" name="text" aria-label="${esc(x.listTitle)}" placeholder="${esc(x.listHint)}" autocomplete="off"><button class="btn sm" type="submit">더하기</button></form></section>
    </div>`;
  },

  actions: {
    zoom(el) { showPicture(el.querySelector('img').getAttribute('src')); },
    topic(el) { openTopic(el.dataset.id); },
    async remove(el) {
      const n = notes();
      n.list.splice(Number(el.dataset.i), 1);
      await save(n); toast('지웠어요'); nav.rerender();
    },
  },

  forms: {
    async add(form) {
      const text = formValues(form).text.trim();
      if (!text) return;
      const n = notes();
      n.list.push(text);
      await save(n); nav.rerender();
    },
  },
};
