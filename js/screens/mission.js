// 미션: 찍을 사진·동영상을 날짜와 장소별로 모아 보고, 여기서 바로 올려요. (목록과 올리기는 components/missionBlock.js)
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { sheet, toast } from '../ui.js';
import { nav } from '../nav.js';
import { esc, dow } from '../utils.js';
import { getNow } from '../config.js';
import { keepChipPosition } from '../lib/chipbar.js';
import { fileIds } from '../reel/project.js';
import { missionItems, filled, row, put, drop, viewHTML } from '../components/missionBlock.js';

let chip = null, have = new Set(), urls = [];
const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };
const DATE = /^(\d+)\/(\d+)$/;
const dayOf = (d) => { const m = DATE.exec(d); return m && store.trip().days.find((x) => Number(x.date.slice(5, 7)) === Number(m[1]) && Number(x.date.slice(8)) === Number(m[2])); };
const chipName = (d) => (d === '고르기' ? '나중에 고르기' : dayOf(d) ? `${d}(${dow(dayOf(d).date)})` : d);
export default {
  id: 'mission', tab: 'more',

  async render() {
    freeUrls();
    if (!missionItems().length) return `${header('미션')}<div class="stack"><div class="card stack" style="gap:10px"><b>미션 목록이 아직 없어요</b><div class="small muted">데이터 관리에서 파일을 가져오면 나타나요.</div><button class="btn block" data-go="sync">${ic('sync', 'sm')}데이터 관리로 가기</button></div></div>`;
    have = await fileIds();
    const get = filled(have), items = missionItems(), dates = [...new Set(items.map((x) => x.date))];
    const now = getNow().date, today = dates.find((d) => dayOf(d)?.date === now);
    if (!dates.includes(chip)) chip = today || dates[0];
    const count = (list) => ({ done: list.filter(get).length, all: list.length }), total = count(items), list = items.filter((x) => x.date === chip), here = count(list);
    const places = [...new Set(list.map((x) => x.place))];
    const cards = await Promise.all(places.map(async (p) => {
      const of = list.filter((x) => x.place === p), c = count(of);
      return `<section class="card"><div class="row sp"><b>${esc(p)}</b><span class="pill ${c.done === c.all ? '' : 'gray'} num">${c.done}/${c.all}</span></div>${(await Promise.all(of.map((it) => row(it, get(it), urls)))).join('')}</section>`;
    }));
    return `${header('미션')}<div class="stack">
      ${store.setting('film') ? '' : '<div class="card flat small">영상 구성이 아직 없어서 일부 칸에는 넣을 수 없어요. 데이터 관리에서 가져와 주세요.</div>'}
      <section class="card"><div class="row sp"><div><div class="tiny muted">${esc(chipName(chip))}</div><div class="big num">${here.done} / ${here.all}</div></div>
        <div style="text-align:right"><div class="tiny muted">전체</div><div class="big num">${total.done} / ${total.all}</div></div></div>
        <div class="bar" style="margin-top:10px"><i style="width:${total.done / total.all * 100}%"></i></div>
        <div class="tiny muted" style="margin-top:8px">동영상은 가로로 눕혀 10초 넘게. 말하는 장면은 가까이서 찍어요.</div></section>
      <div class="chips" id="shot-days">${dates.map((d) => { const c = count(items.filter((x) => x.date === d)); return `<button class="chip num" data-action="day" data-d="${esc(d)}" aria-current="${d === chip}">${esc(chipName(d))}<small>${c.done}/${c.all}</small></button>`; }).join('')}</div>
      ${cards.join('')}
    </div>`;
  },

  mount(el) { keepChipPosition(el.querySelector('#shot-days'), 'shot-days'); },
  unmount() { freeUrls(); },

  actions: {
    day(el) { chip = el.dataset.d; nav.rerender(); },
    async look(el) { // 크게 보기: 바꾸거나 뺄 수 있어요
      const it = missionItems().find((x) => x.id === el.dataset.id), x = filled(await fileIds())(it), f = x && await db.get('files', x.f);
      if (!f) return;
      const u = URL.createObjectURL(f.blob);
      sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${esc(it.label)}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>${viewHTML(it, x, u)}`, {
        changes: { async put(input) { const ok = await put(input); nav.rerender(); if (ok) sheet.close(); } },
        actions: { async drop() { await drop(it); sheet.close(); toast('뺐어요'); nav.rerender(); } },
      });
    },
  },

  changes: { async put(el) { await put(el); nav.rerender(); } },
};
