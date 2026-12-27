// 추천: 음식·카페·쇼핑·관광지·기타를 표로 보고, 분류·지역으로 거르고, 일정에 넣어요
import { store } from '../store.js';
import { ic } from '../icons.js';
import { REC_CATS } from '../config.js';
import { header } from '../components/header.js';
import { filterHead, openColumnFilter } from '../components/columnFilter.js';
import { openPlanSheet } from '../components/planSheet.js';
import { placeLink } from '../lib/links.js';
import { tripRegions } from '../lib/regions.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { esc, linkify, formValues } from '../utils.js';

const PLAN_KIND = { 음식: 'food', 카페: 'food', 쇼핑: 'shop', 관광지: 'sight', 기타: 'sight' };
const off = { cat: new Set(), region: new Set() }; // 열마다 체크를 뺀 값
let filling = null; // 일정의 '아직 안 정한 칸'에서 왔으면 그 일정 id

const all = () => store.all('recs');
// 지역 이름은 여행의 지역 순서대로, 그 밖의 값은 뒤에
function regionNames() {
  const trip = tripRegions(store.trip(), store.all('stays')).map((r) => r.name);
  const used = [...new Set(all().map((r) => r.region).filter(Boolean))];
  return [...new Set([...trip.filter((n) => used.includes(n)), ...used])];
}
const values = (key) => (key === 'cat' ? REC_CATS : [...regionNames(), ...(all().some((r) => !r.region) ? [''] : [])]);
const passes = (r) => !off.cat.has(r.cat) && !off.region.has(r.region || '');
const mapQuery = (r) => r.q || [r.name, r.address || r.region].filter(Boolean).join(' ');
const sorted = (rows) => {
  const regions = regionNames();
  // 지역 → 분류 → 확정한 곳 먼저 → 이름순
  return [...rows].sort((a, b) => regions.indexOf(a.region) - regions.indexOf(b.region) || REC_CATS.indexOf(a.cat) - REC_CATS.indexOf(b.cat)
    || isFixed(b) - isFixed(a) || a.name.localeCompare(b.name, 'ko'));
};

// 일정에서 "추천 보기"를 눌렀을 때: 그 지역·분류만 보여주고, 고른 곳을 그 칸에 넣을 수 있게 해요
export function openRecsFor({ cat, region, planId }) {
  filling = planId;
  off.cat = new Set(REC_CATS.filter((c) => c !== cat));
  off.region = new Set(region && all().some((r) => r.region === region) ? values('region').filter((v) => v !== region) : []);
  nav.go('recs');
}

const isFixed = (r) => /(^|[^미])확정/.test(r.memo || '');
const row = (r) => `<tr data-action="detail" data-id="${r.id}" role="button" tabindex="0">
  <td>${esc(r.cat)}</td>
  <td class="memo"><b>${esc(r.name)}</b>${isFixed(r) ? ' <span class="pill brand">확정</span>' : ''}${r.address ? `<div class="tiny muted">${esc(r.address)}</div>` : ''}</td>
  <td class="tiny">${esc(r.hours || '-')}</td>
  <td class="tiny">${esc(r.region || '-')}</td>
  <td class="rlinks"><a href="${placeLink(mapQuery(r))}" target="_blank" rel="noopener" aria-label="${esc(r.name)} 지도">${ic('pin', 'sm')}</a>${r.links?.[0] ? `<a href="${esc(r.links[0].url)}" target="_blank" rel="noopener" aria-label="${esc(r.name)} 링크">${ic('link', 'sm')}</a>` : ''}</td></tr>`;

function openDetail(id) {
  const r = store.byId('recs', id);
  const plan = filling && store.byId('plans', filling);
  const line = (label, value) => (value ? `<div class="rline"><span class="tiny muted">${label}</span><span>${value}</span></div>` : '');
  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${esc(r.name)}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="stack" style="gap:8px">
      ${line('분류', esc(r.cat))}${line('지역', esc(r.region))}${line('주소', esc(r.address))}${line('운영시간', esc(r.hours))}
      ${line('메모', linkify(esc(r.memo)).replace(/\n/g, '<br>'))}
      ${line('링크', (r.links || []).map((l) => `<a class="rlink" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label || '링크')}</a>`).join(''))}
      <a class="btn line block" href="${placeLink(mapQuery(r))}" target="_blank" rel="noopener">${ic('pin', 'sm')}지도에서 보기</a>
      ${plan ? `<button class="btn block" data-action="fill">${ic('cal', 'sm')}‘${esc(plan.name)}’에 넣기</button>` : `<button class="btn block" data-action="to-plan">${ic('cal', 'sm')}일정에 넣기</button>`}
      <button class="btn line block" data-action="edit-rec">${ic('pen', 'sm')}고치기</button></div>`, {
    actions: {
      'edit-rec'() { sheet.close(); openForm(id); },
      'to-plan'() {
        const trip = store.trip(), region = tripRegions(trip, store.all('stays')).find((x) => x.name === r.region);
        const day = region && !region.days.some((d) => d.n === ui.day) ? region.days[0].n : ui.day;
        sheet.close();
        openPlanSheet({ day, preset: { name: r.name, kind: PLAN_KIND[r.cat], q: mapQuery(r), memo: [r.address, r.hours].filter(Boolean).join(' · ') } });
      },
      async fill() {
        const slot = plan.name.split(':')[0];
        await store.save('plans', { ...plan, seedName: plan.seedName || plan.name, name: `${slot}: ${r.name}`, q: mapQuery(r), lat: undefined, lon: undefined, res: '', memo: [r.address, r.hours].filter(Boolean).join(' · ') });
        filling = null; off.cat.clear(); off.region.clear();
        ui.day = plan.day; ui.sel = plan.id;
        toast('일정에 넣었어요');
        // 창을 닫으면 방문 기록이 한 칸 되돌아가요. 그게 끝난 뒤에 화면을 옮겨야 제자리로 돌아오지 않아요
        if (history.state?.sheet) addEventListener('popstate', () => nav.go('timeline'), { once: true });
        else setTimeout(() => nav.go('timeline'));
        sheet.close();
      },
    },
  });
}

// 링크 칸: 한 줄에 하나, "이름 주소" 또는 주소만
const linksText = (links) => (links || []).map((l) => (l.label && l.label !== '링크' ? `${l.label} ${l.url}` : l.url)).join('\n');
const parseLinks = (text) => String(text).split('\n').map((line) => {
  const hit = line.match(/https?:\/\/\S+/);
  return hit ? { label: line.slice(0, hit.index).trim() || '링크', url: hit[0] } : null;
}).filter(Boolean);

function openForm(id) {
  const r = id ? store.byId('recs', id) : null;
  const one = (list) => [...list].filter((v) => !off.cat.has(v))[0];
  const v = r || { cat: (off.cat.size && one(REC_CATS)) || REC_CATS[0], name: '', address: '', hours: '', region: (off.region.size && values('region').find((x) => !off.region.has(x))) || '', memo: '', links: [] };
  const field = (name, label, value, hint = '') => `<div class="field"><label class="lbl" for="rc-${name}">${label}</label><input class="inp" id="rc-${name}" name="${name}" value="${esc(value)}" placeholder="${hint}" autocomplete="off"></div>`;
  const names = tripRegions(store.trip(), store.all('stays')).map((x) => x.name);
  const regions = [...new Set([...names, ...regionNames(), v.region].filter(Boolean))];
  let confirmDel = false;
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">${r ? '추천 고치기' : '추천 추가'}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:12px">
      <div class="grid2"><div class="field"><label class="lbl" for="rc-cat">분류</label><select class="inp" id="rc-cat" name="cat">${REC_CATS.map((c) => `<option ${c === v.cat ? 'selected' : ''}>${c}</option>`).join('')}</select></div>
        <div class="field"><label class="lbl" for="rc-region">지역</label><select class="inp" id="rc-region" name="region"><option value="">-</option>${regions.map((n) => `<option ${n === v.region ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div></div>
      ${field('name', '이름', v.name)}${field('address', '주소', v.address)}${field('hours', '운영시간', v.hours, '예: 매일 9~18시')}
      <div class="field"><label class="lbl" for="rc-links">링크 (한 줄에 하나)</label><textarea class="inp" id="rc-links" name="links" rows="2" placeholder="https://">${esc(linksText(v.links))}</textarea></div>
      <div class="field"><label class="lbl" for="rc-memo">메모</label><textarea class="inp" id="rc-memo" name="memo" rows="3">${esc(v.memo)}</textarea></div>
      <button class="btn block" type="submit">${r ? '저장' : '추가'}</button>
      ${r ? `<button class="btn danger block" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button>` : ''}
    </form>`, {
    forms: { async save(form) {
      const f = formValues(form);
      const data = { cat: f.cat, region: f.region, name: f.name.trim(), address: f.address.trim(), hours: f.hours.trim(), links: parseLinks(f.links), memo: f.memo.trim() };
      if (!data.name) { toast('이름을 입력해 주세요'); return; }
      // 이름이나 주소를 바꾸면 예전 지도 검색어는 쓰지 않아요
      const q = r && data.name === r.name && data.address === r.address ? r.q : '';
      await store.save('recs', { ...(r || { tripId: store.trip().id }), ...data, q, edited: true });
      off.cat.delete(data.cat); off.region.delete(data.region); // 방금 적은 것이 가려지지 않게
      sheet.close(); toast(r ? '저장했어요' : '추가했어요'); nav.rerender();
    } },
    actions: { async delete() {
      if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      // 처음에 채운 곳을 지우면, 목록을 새로 만들어도 다시 나타나지 않게 적어 둬요
      if (r.src === 'seed') await store.setSetting('recsRemoved', [...(store.setting('recsRemoved') || []), r.id]);
      await store.remove('recs', r.id); sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'recs', tab: 'more',

  async render() {
    const rows = sorted(all().filter(passes));
    const plan = filling && store.byId('plans', filling);
    const filtered = off.cat.size || off.region.size;
    return `${header('추천', plan ? { back: 'timeline' } : {})}<div class="stack" style="padding-bottom:64px">
      ${plan ? `<div class="card flat row sp"><span class="small">‘<b>${esc(plan.name)}</b>’에 넣을 곳을 고르세요</span><button class="btn sm line" data-action="cancel-fill">취소</button></div>` : ''}
      <div class="row sp"><span class="tiny muted">${filtered ? `${rows.length}곳 / 전체 ${all().length}곳` : `전체 ${all().length}곳`}</span>
        ${filtered ? '<button class="btn sm line" data-action="reset-filter">필터 지우기</button>' : ''}</div>
      ${all().length ? `<section class="card xbox"><table class="xtable rtable">
        <thead><tr><th>${filterHead('cat', '분류', off.cat.size)}</th><th>이름 · 주소</th><th>운영시간</th><th>${filterHead('region', '지역', off.region.size)}</th><th>링크</th></tr></thead>
        <tbody>${rows.map(row).join('') || '<tr><td colspan="5" class="muted" style="text-align:center">조건에 맞는 곳이 없어요</td></tr>'}</tbody></table></section>`
        : '<div class="card flat small muted" style="text-align:center;padding:26px 14px">아직 추천이 없어요. 오른쪽 아래 + 로 적거나, 데이터 관리에서 가져오세요.</div>'}
    </div>
    <button class="fab" data-action="add" aria-label="추천 추가" title="추천 추가">${ic('plus', 'lg')}</button>`;
  },

  actions: {
    add() { openForm(null); },
    detail(el, e) { if (!e.target.closest('a')) openDetail(el.dataset.id); },
    filter(el) {
      const key = el.dataset.col;
      openColumnFilter({
        label: key === 'cat' ? '분류' : '지역', values: values(key), off: off[key], show: (v) => v || '-',
        note: (v) => `${all().filter((r) => (r[key] || '') === v).length}곳`,
        apply: (next) => { off[key] = next; nav.rerender(); },
      });
    },
    'reset-filter'() { off.cat.clear(); off.region.clear(); nav.rerender(); },
    'cancel-fill'() { filling = null; off.cat.clear(); off.region.clear(); nav.go('timeline'); },
  },
};
