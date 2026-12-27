// 때가 되면 나타나는 화면: 위에 그림(누르면 크게), 이야기 주제, 함께 정한 것 목록.
// 그림과 글은 데이터(설정 'extra')에서 읽어요. 주제와 질문은 여기서 직접 넣고(설정 'extraTopics'), 적은 답은 'extraNotes' 에 저장해요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { showPicture } from '../components/splash.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { extraOpen, extraView } from '../lib/extra.js';
import { esc, formValues, uid } from '../utils.js';

const notes = () => { const n = store.setting('extraNotes'); return { answers: { ...(n?.answers || {}) }, list: [...(n?.list || [])] }; };
const save = (n) => store.setSetting('extraNotes', n);
const topics = () => store.setting('extraTopics') || [];
const keyOf = (topic, q) => `${topic.id}|${q}`; // 질문 순서를 바꿔도 답이 따라가게 질문 글로 묶어요
const answered = (topic, n) => topic.q.filter((q) => n.answers[keyOf(topic, q)]?.trim()).length;
const sheetTitle = (text) => `<div class="row sp"><b style="font-size:16px">${text}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>`;

function openEdit(id) {
  const topic = topics().find((t) => t.id === id);
  let confirmDel = false;
  sheet.open(`${sheetTitle(topic ? '주제 고치기' : '주제 더하기')}
    <form data-form="topic" class="stack" style="gap:10px;margin-top:10px">
      <div class="field"><label class="lbl" for="xt-t">주제</label><input class="inp" id="xt-t" name="title" value="${esc(topic?.title || '')}" required></div>
      <div class="field"><label class="lbl" for="xt-s">한 줄 설명 (선택)</label><input class="inp" id="xt-s" name="sub" value="${esc(topic?.sub || '')}"></div>
      <div class="field"><label class="lbl" for="xt-q">질문 (한 줄에 하나씩)</label><textarea class="inp" id="xt-q" name="q" rows="5">${esc((topic?.q || []).join('\n'))}</textarea></div>
      <button class="btn block" type="submit">저장</button>
      ${topic ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">주제 삭제</span></button>` : ''}</form>`, {
    forms: { async topic(form) {
      const f = formValues(form), title = f.title.trim();
      if (!title) { toast('주제를 적어 주세요'); return; }
      const lines = [...new Set(f.q.split('\n').map((x) => x.trim()).filter(Boolean))];
      const row = { id: topic?.id || uid(), title, sub: f.sub.trim(), q: lines.length ? lines : [title] };
      const list = topics();
      await store.setSetting('extraTopics', topic ? list.map((t) => (t.id === row.id ? row : t)) : [...list, row]);
      sheet.close(); toast('저장했어요'); nav.rerender();
    } },
    actions: { async delete() {
      if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      await store.setSetting('extraTopics', topics().filter((t) => t.id !== id));
      sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

function openTopic(id) {
  const topic = topics().find((t) => t.id === id);
  if (!topic) return;
  const n = notes();
  let timer;
  sheet.open(`${sheetTitle(esc(topic.title))}
    <div class="tiny muted" style="margin-bottom:10px">${topic.sub ? esc(topic.sub) + ' · ' : ''}적는 대로 저장돼요</div>
    <form data-form="answers" class="stack" style="gap:12px">${topic.q.map((q, i) => `<div class="field"><label class="lbl" for="xq${i}">${esc(q)}</label><textarea class="inp" id="xq${i}" name="q${i}" data-i="${i}" placeholder="이야기한 것을 적어요">${esc(n.answers[keyOf(topic, q)] || '')}</textarea></div>`).join('')}
      <button class="btn block" type="submit">다 이야기했어요</button>
      <button class="btn line block" type="button" data-action="edit">${ic('pen', 'sm')}주제·질문 고치기</button></form>`, {
    mount(el) { // 늦은 밤에 뒤로가기를 눌러도 적은 것이 남게, 칠 때마다 저장해요
      el.querySelector('form').addEventListener('input', (e) => {
        if (e.target.dataset.i === undefined) return;
        n.answers[keyOf(topic, topic.q[e.target.dataset.i])] = e.target.value;
        save({ answers: { ...n.answers }, list: notes().list });
        clearTimeout(timer); timer = setTimeout(() => nav.rerender(), 600); // 뒤의 화면 숫자는 잠깐 쉬었을 때 고쳐요
      });
    },
    forms: { answers() { sheet.close(); nav.rerender(); } },
    actions: { edit() { openEdit(id); } },
  });
}

export default {
  id: 'extra', tab: 'more',

  async render() {
    const x = extraView();
    if (!x) return '';
    const n = notes(), list = topics();
    return `${header(esc(x.name), { back: extraOpen() ? 'home' : 'settings' })}<div class="stack">
      <button class="xpic" data-action="zoom" aria-label="그림 크게 보기"><img src="${x.image}" alt="${esc(x.slogan)}"></button>
      <div class="xslogan"><b>${esc(x.slogan)}</b><div class="small muted">${esc(x.intro)}</div></div>
      ${list.length ? `<section class="card flist">${list.map((t, i) => { const done = answered(t, n);
        return `<div class="frow" role="button" tabindex="0" data-action="topic" data-id="${t.id}"><span class="ficon ${done === t.q.length ? 'full' : 'dir'}">${done === t.q.length ? ic('tick') : `<b class="num">${i + 1}</b>`}</span>
          <span class="grow"><b>${esc(t.title)}</b><span class="tiny muted">${esc(t.sub)}</span></span><span class="tiny muted num">${done}/${t.q.length}</span>${ic('chev', 'sm')}</div>`; }).join('')}</section>`
        : '<div class="card flat small muted" style="text-align:center;padding:18px">아직 주제가 없어요.</div>'}
      <button class="btn line block" data-action="new-topic">${ic('plus', 'sm')}주제 더하기</button>
      <section class="card"><b>${esc(x.listTitle)}</b>
        ${n.list.map((text, i) => `<div class="row xline"><span class="grow">${i + 1}. ${esc(text)}</span><button class="xbtn" data-action="remove" data-i="${i}" aria-label="삭제">${ic('x', 'sm')}</button></div>`).join('')}
        <form data-form="add" class="row" style="gap:8px;margin-top:10px"><input class="inp grow" name="text" aria-label="${esc(x.listTitle)}" placeholder="${esc(x.listHint)}" autocomplete="off"><button class="btn sm" type="submit">더하기</button></form></section>
    </div>`;
  },

  actions: {
    zoom(el) { showPicture(el.querySelector('img').getAttribute('src')); },
    topic(el) { openTopic(el.dataset.id); },
    'new-topic'() { openEdit(null); },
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
