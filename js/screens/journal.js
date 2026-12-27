// 여행 기록: 날짜별 일기와 사진·동영상 모으기 (자료 목록의 이름은 예전대로 photos, 동영상은 video 표시)
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { header } from '../components/header.js';
import { regionDays, pickRegion } from '../components/regionDays.js';
import { keepChipPosition } from '../lib/chipbar.js';
import { sheet, toast, ui } from '../ui.js';
import { nav } from '../nav.js';
import { missionBlock, missionActions } from '../components/missionBlock.js';
import { missionsOf } from '../lib/missions.js';
import { shrinkImage } from '../lib/image.js';
import { esc, md, dow, uid, formValues } from '../utils.js';

const VIDEO_MAX = 100 * 1024 * 1024; // 저장 공간과 내보내기를 생각해 동영상 하나는 100MB 까지
const urls = [];
const blobUrl = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const dayOfDate = () => store.trip().days.find((d) => d.date === ui.jdate) || store.trip().days[0];

async function openPhoto(id) {
  const p = store.byId('photos', id);
  const f = p.fileId ? await db.get('files', p.fileId) : null;
  let confirmDel = false;
  const tone = `linear-gradient(135deg,hsl(${p.hue} 50% 58%),hsl(${p.hue + 35} 55% 36%))`;
  const media = !f ? `<div class="tile" style="aspect-ratio:16/9;font-size:14px;background:${tone}">${p.fileId ? '파일이 이 기기에 없어요' : `${esc(p.caption)} (예시 사진)`}</div>`
    : p.video ? `<video src="${blobUrl(f.blob)}" controls playsinline preload="metadata" style="display:block;width:100%;max-height:60vh;border-radius:12px;background:#000"></video>`
    : `<img src="${blobUrl(f.blob)}" alt="${esc(p.caption)}" style="width:100%;border-radius:12px">`;
  sheet.open(`<div class="row sp" style="margin-bottom:8px"><b style="font-size:16px">${esc(p.caption || (p.video ? '동영상' : '사진'))}</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    ${media}
    <form data-form="cap" class="stack" style="gap:8px;margin-top:10px"><div class="field"><label class="lbl" for="ph-c">설명</label><input class="inp" id="ph-c" name="caption" value="${esc(p.caption)}"></div>
      <div class="row" style="gap:8px"><button class="btn grow" type="submit">저장</button><button class="btn danger" type="button" data-action="delete">${ic('trash', 'sm')}<span id="del-label">삭제</span></button></div></form>`, {
    forms: { async cap(form) { p.caption = formValues(form).caption.trim(); await store.save('photos', p); sheet.close(); nav.rerender(); } },
    actions: { async delete() {
      if (!confirmDel) { confirmDel = true; document.getElementById('del-label').textContent = '정말 삭제'; return; }
      if (p.fileId) await db.delete('files', p.fileId);
      await store.remove('photos', id); sheet.close(); toast('삭제했어요'); nav.rerender();
    } },
  });
}

export default {
  id: 'journal', tab: 'more',

  async render() {
    urls.splice(0).forEach((u) => URL.revokeObjectURL(u));
    const trip = store.trip(), date = ui.jdate;
    // 쓰던 일기는 사진을 넣거나 미션을 눌러 화면을 다시 그려도 남겨요
    const typing = document.getElementById('jt');
    const draft = typing && typing.dataset.date === date && typing.value !== typing.defaultValue ? typing.value : null;
    const entry = store.all('journal').find((j) => j.date === date);
    const dayInfo = trip.days.find((d) => d.date === date);
    const dayGoals = dayInfo && missionsOf(dayInfo).length ? `<section class="card">${missionBlock(dayInfo, { title: '이날의 미션' })}</section>` : '';
    const region = regionDays(trip, dayOfDate().n, { chipsId: 'jr-days', key: 'jregion' });
    const inRegion = new Set(region.dates.map((d) => d.date));
    const photos = store.all('photos').filter((p) => !region.name || inRegion.has(p.date));
    const files = new Map((await db.getAll('files')).map((f) => [f.id, f]));
    const others = store.all('journal').filter((j) => j.date !== date && j.text && (!region.name || inRegion.has(j.date))).sort((a, b) => b.date.localeCompare(a.date));
    return `${header('여행 기록', { right: region.select })}<div class="stack">
      ${region.chips}
      ${dayGoals}
      <section class="card"><div class="row sp"><b>${md(date)}(${dow(date)}) 일기</b><span class="pill gray">${entry?.text ? '저장됨' : '아직 비어 있어요'}</span></div>
        <form data-form="diary" class="stack" style="gap:8px;margin-top:8px"><label class="lbl" for="jt" style="margin:0">오늘 있었던 일을 적어 보세요</label>
          <textarea class="inp" id="jt" name="text" data-date="${date}" placeholder="* 최고의 순간, 고마웠던 것, 웃겼던 것, 아쉬웠던 것">${esc(draft ?? entry?.text ?? '')}</textarea>
          <div class="row" style="gap:8px"><label class="btn sm line" for="jphoto" style="cursor:pointer">${ic('camera', 'sm')}사진·동영상 추가</label><input id="jphoto" type="file" accept="image/*,video/*" multiple hidden data-change="photos"><button class="btn sm" type="submit">일기 저장</button></div></form></section>

      <div class="sec-t"><h3>기록</h3><span class="num">${photos.length}개</span></div>
      <div class="photos">${photos.map((p) => { const f = p.fileId ? files.get(p.fileId) : null;
        const tone = `linear-gradient(135deg,hsl(${p.hue} 50% 58%),hsl(${p.hue + 35} 55% 36%))`;
        const bg = f && !p.video ? `background-image:url('${blobUrl(f.blob)}')` : `background:${tone}`;
        const inner = p.video ? `${f ? `<video src="${blobUrl(f.blob)}#t=0.1" preload="metadata" muted playsinline tabindex="-1"></video>` : ''}<span class="playb">${ic('play', 'sm')}</span>` : f ? '' : esc(p.caption);
        return `<button class="tile" style="${bg}" data-action="photo" data-id="${p.id}" aria-label="${esc(p.caption)}${p.video ? ' 동영상' : ''}">${inner}</button>`; }).join('')}</div>

      ${others.length ? `<div class="sec-t"><h3>다른 날 일기</h3></div>${others.map((j) => `<section class="card"><div class="tiny muted">${md(j.date)}(${dow(j.date)})</div><div class="small" style="margin-top:4px">${esc(j.text)}</div></section>`).join('')}` : ''}
    </div>`;
  },

  mount(el) {
    keepChipPosition(el.querySelector('#jr-days'), `journal-days-${ui.jregion ?? 'all'}`);
  },

  actions: {
    day(el) { ui.jdate = store.trip().days.find((d) => d.n === Number(el.dataset.n)).date; nav.rerender(); },
    ...missionActions,
    photo(el) { openPhoto(el.dataset.id); },
  },

  changes: {
    region(el) {
      const n = pickRegion(el.value, dayOfDate().n, 'jregion');
      ui.jdate = store.trip().days.find((d) => d.n === n).date;
      nav.rerender();
    },
    async photos(el) {
      const picked = [...el.files]; if (!picked.length) return;
      let saved = 0, big = 0, failed = 0;
      for (const file of picked) {
        const video = file.type.startsWith('video/');
        if (video && file.size > VIDEO_MAX) { big++; continue; }
        try {
          const blob = video ? file : await shrinkImage(file);
          const fileId = uid();
          await db.put('files', { id: fileId, name: file.name, type: blob.type || file.type, size: blob.size, blob, updatedAt: Date.now() });
          await store.save('photos', { tripId: store.trip().id, date: ui.jdate, caption: file.name.replace(/\.[^.]+$/, ''), fileId, hue: 200, video });
          saved++;
        } catch { failed++; }
      }
      toast([saved && `${saved}개를 저장했어요`, big && `동영상 ${big}개는 100MB 가 넘어 뺐어요`, failed && `${failed}개는 저장하지 못했어요`].filter(Boolean).join(' · '));
      nav.rerender();
    },
  },

  forms: {
    async diary(form) {
      const text = formValues(form).text.trim();
      const cur = store.all('journal').find((j) => j.date === ui.jdate);
      await store.save('journal', { ...(cur || { tripId: store.trip().id, date: ui.jdate }), text });
      toast('일기를 저장했어요'); nav.rerender();
    },
  },
};
