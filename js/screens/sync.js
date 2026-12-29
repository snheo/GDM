// 데이터 관리: 암호화 파일로 내보내기 / 가져오기 (서버 없이 파일로 동기화)
//  - 내보내기: 테이블별 선택, 첨부 파일별 선택, 한 파일 또는 테이블마다 따로, 민감 항목 제외
//  - 가져오기: 파일 열기 → 내용 미리 보기 → 가져올 것 선택 → 교체 / 합치기
import { store } from '../store.js';
import { db } from '../db.js';
import { ic } from '../icons.js';
import { EXPORTABLE, TABLE_LABELS } from '../config.js';
import { header } from '../components/header.js';
import { toast } from '../ui.js';
import { nav } from '../nav.js';
import { exportEncrypted, openPackage, applyPackage, sharable } from '../lib/transfer.js';
import { reelOpen, reelName } from '../lib/extra.js';
import { initUiState } from '../lib/uistate.js';
import { esc, fmtBytes, download, sleep, $ } from '../utils.js';

let imp = null; // 지금 열어 본 가져오기 파일 { name, payload }

const checked = (name, root = '#screen') => [...document.querySelectorAll(`${root} input[name="${name}"]:checked`)].map((i) => i.value);
const setAll = (name, on, root = '#screen') => document.querySelectorAll(`${root} input[name="${name}"]`).forEach((i) => { i.checked = on; });

function importHTML() {
  if (!imp) return '';
  const { payload, name } = imp;
  const tables = Object.keys(payload.tables);
  const sk = payload.skipped?.sensitive || 0;
  return `<hr class="dash">
    <div class="row" style="gap:6px;flex-wrap:wrap"><span class="pill">${ic('shield', 'sm')}열었어요</span><span class="small muted">${esc(name)}</span></div>
    <dl class="kv" style="margin-top:8px"><dt>여행</dt><dd>${esc(payload.meta.trip || '-')}</dd><dt>만든 시각</dt><dd class="num">${esc(new Date(payload.meta.createdAt).toLocaleString('ko-KR'))}</dd><dt>데이터 버전</dt><dd>${payload.meta.dataVersion}</dd></dl>
    ${sk ? `<div class="card flat small" style="margin-top:8px">${ic('lock', 'sm')} 민감 항목 ${sk}개는 보내는 쪽에서 빼고 보냈어요.</div>` : ''}
    <div class="row sp" style="margin-top:10px"><b class="small">가져올 테이블</b><span><button class="btn sm line" data-action="sel" data-name="it" data-v="1">모두</button> <button class="btn sm line" data-action="sel" data-name="it" data-v="0">해제</button></span></div>
    ${tables.map((t) => `<label class="optrow"><input type="checkbox" name="it" value="${t}" checked><span class="grow">${esc(TABLE_LABELS[t] || t)}</span><span class="tiny muted num">파일 ${payload.tables[t].length}개 · 내 것 ${store.all(t).length}개</span></label>`).join('')}
    ${payload.files?.length ? `<div class="row sp" style="margin-top:10px"><b class="small">첨부 파일</b><span><button class="btn sm line" data-action="sel" data-name="if" data-v="1">모두</button> <button class="btn sm line" data-action="sel" data-name="if" data-v="0">해제</button></span></div>
      ${payload.files.map((f) => `<label class="optrow"><input type="checkbox" name="if" value="${f.id}" checked><span class="grow">${esc(f.name)}</span><span class="tiny muted num">${fmtBytes(f.size)}</span></label>`).join('')}` : ''}
    <div class="field" style="margin-top:12px"><span class="lbl">어떻게 가져올까요?</span>
      <label class="optrow"><input type="radio" name="imode" value="replace" checked><span class="grow"><b class="small">교체</b><span class="tiny muted" style="display:block">선택한 테이블을 파일 내용으로 바꿔요. 보낸 사람과 같은 화면이 돼요.</span></span></label>
      <label class="optrow"><input type="radio" name="imode" value="merge"><span class="grow"><b class="small">합치기</b><span class="tiny muted" style="display:block">내 것과 합치고, 같은 항목은 더 최근에 고친 쪽을 남겨요.</span></span></label></div>
    <button class="btn block" data-action="do-import" style="margin-top:10px">${ic('upload', 'sm')}가져오기</button>`;
}

export default {
  id: 'sync', tab: 'more',

  async render() {
    const files = sharable(await db.getAll('files'));
    const online = navigator.onLine && !store.setting('demoOffline', false);
    const last = store.setting('lastExport');
    return `${header('데이터 관리')}<div class="stack">
      <section class="card"><div class="row sp"><div class="row"><span class="ibox ${online ? '' : 'acc'}">${ic(online ? 'wifi' : 'wifioff')}</span><div><b>${online ? '온라인' : '오프라인 모드'}</b><div class="tiny muted">어느 쪽이든 읽고 쓰기는 이 기기에서 처리돼요</div></div></div>
        <button class="btn sm line" data-action="offline">${online ? '오프라인 체험' : '온라인으로'}</button></div></section>
      <div class="card flat small">${ic('shield', 'sm')} 데이터는 서버로 가지 않아요. 파일로 내보내서 카톡·메일·드라이브 등으로 전달하고, 받는 사람이 비밀번호로 열어요.${last ? `<br>마지막 내보내기: ${esc(last)}` : ''}</div>

      <section class="card"><div class="row" style="gap:8px"><span class="step">1</span><b>내보내기</b></div>
        <div class="row sp" style="margin-top:10px"><b class="small">테이블 선택</b><span><button class="btn sm line" data-action="sel" data-name="xt" data-v="1">모두</button> <button class="btn sm line" data-action="sel" data-name="xt" data-v="0">해제</button></span></div>
        ${EXPORTABLE.map((t) => `<label class="optrow"><input type="checkbox" name="xt" value="${t}" checked><span class="grow">${TABLE_LABELS[t]}</span><span class="tiny muted num">${store.all(t).length}개</span></label>`).join('')}
        <div class="row sp" style="margin-top:12px"><b class="small">첨부 파일 선택</b>${files.length ? `<span><button class="btn sm line" data-action="sel" data-name="xf" data-v="1">모두</button> <button class="btn sm line" data-action="sel" data-name="xf" data-v="0">해제</button></span>` : ''}</div>
        ${files.some((f) => f.type.startsWith('video/')) ? '<div class="tiny muted">동영상은 용량이 커서 빼 두었어요. 필요하면 골라 주세요.</div>' : ''}
        ${files.length ? files.map((f) => `<label class="optrow"><input type="checkbox" name="xf" value="${f.id}" ${f.type.startsWith('video/') ? '' : 'checked'}><span class="grow">${esc(f.name)}</span><span class="tiny muted num">${fmtBytes(f.size)}</span></label>`).join('') : '<div class="tiny muted" style="padding:6px 0">보관함·기록에 올린 PDF·사진이 여기에 나타나요.</div>'}
        <div class="stack" style="gap:8px;margin-top:12px">
          <label class="check"><input type="checkbox" id="xsens"><span>민감 항목도 포함 <span class="muted">(여권 정보 등, 기본은 제외)</span></span></label>
          ${reelOpen() ? `<label class="check"><input type="checkbox" id="xmine"><span>${esc(reelName())} 구성도 포함 <span class="muted">(내 폰으로 옮길 때만 켜세요)</span></span></label>` : ''}
          <label class="check"><input type="checkbox" id="xsplit"><span>테이블마다 따로 파일로 저장</span></label></div>
        <div class="grid2" style="margin-top:12px"><div class="field"><label class="lbl" for="xpw">비밀번호 (6자 이상)</label><input class="inp" id="xpw" type="password" autocomplete="new-password"></div>
          <div class="field"><label class="lbl" for="xpw2">비밀번호 확인</label><input class="inp" id="xpw2" type="password" autocomplete="new-password"></div></div>
        <button class="btn block" data-action="do-export" style="margin-top:10px">${ic('download', 'sm')}암호화해서 내보내기</button>
        <div class="tiny muted" style="margin-top:6px">비밀번호는 파일과 다른 방법(말로, 다른 메신저 등)으로 알려주세요. 잊어버리면 열 수 없어요.</div></section>

      <section class="card"><div class="row" style="gap:8px"><span class="step">2</span><b>가져오기</b></div>
        <div class="grid2" style="margin-top:10px"><div class="field"><label class="lbl" for="ifile">파일 (.gildongmu / .json)</label><input class="inp" id="ifile" type="file"></div>
          <div class="field"><label class="lbl" for="ipw">비밀번호</label><input class="inp" id="ipw" type="password" autocomplete="current-password"></div></div>
        <button class="btn line block" data-action="open-import" style="margin-top:10px">${ic('file', 'sm')}파일 열어 보기</button>
        <div id="imp-result">${importHTML()}</div></section>

      <div class="card flat small">${ic('alert', 'sm')} 브라우저 데이터를 지우면 저장된 내용도 사라져요. 중요한 여행은 가끔 내보내서 파일로 보관하세요.</div></div>`;
  },

  actions: {
    sel(el) { setAll(el.dataset.name, el.dataset.v === '1'); },

    async offline() { await store.setSetting('demoOffline', !store.setting('demoOffline', false)); toast(store.setting('demoOffline') ? '오프라인 모드로 표시해요 (체험)' : '온라인으로 돌아왔어요'); nav.rerender(); },

    async 'do-export'(el) {
      const tables = checked('xt'), fileIds = checked('xf');
      const pw = $('#xpw').value, pw2 = $('#xpw2').value;
      if (!tables.length && !fileIds.length) { toast('내보낼 테이블이나 파일을 하나 이상 골라 주세요'); return; }
      if (pw.length < 6) { toast('비밀번호는 6자 이상으로 해 주세요'); $('#xpw').focus(); return; }
      if (pw !== pw2) { toast('비밀번호 확인이 달라요'); $('#xpw2').focus(); return; }
      el.disabled = true;
      try {
        const outs = await exportEncrypted({ tables, fileIds, includeSensitive: $('#xsens').checked, withMine: !!$('#xmine')?.checked, split: $('#xsplit').checked }, pw);
        for (const o of outs) { download(o.blob, o.name); await sleep(400); }
        const skipped = outs.reduce((a, o) => a + (o.skippedSensitive || 0), 0);
        await store.setSetting('lastExport', new Date().toLocaleString('ko-KR'));
        toast(`파일 ${outs.length}개를 내보냈어요${skipped ? ` · 민감 항목 ${skipped}개는 제외` : ''}`);
        nav.rerender();
      } catch (err) { console.error(err); toast('내보내기에 실패했어요: ' + err.message); }
      el.disabled = false;
    },

    async 'open-import'(el) {
      const file = $('#ifile').files[0], pw = $('#ipw').value;
      if (!file) { toast('가져올 파일을 골라 주세요'); return; }
      if (!pw) { toast('비밀번호를 입력해 주세요'); $('#ipw').focus(); return; }
      el.disabled = true;
      try { imp = { name: file.name, payload: await openPackage(file, pw) }; $('#imp-result').innerHTML = importHTML(); }
      catch (err) { imp = null; $('#imp-result').innerHTML = ''; toast(err.message); }
      el.disabled = false;
    },

    async 'do-import'(el) {
      if (!imp) return;
      const tables = checked('it'), fileIds = checked('if'), mode = document.querySelector('#screen input[name="imode"]:checked').value;
      if (!tables.length && !fileIds.length) { toast('가져올 항목을 하나 이상 골라 주세요'); return; }
      el.disabled = true;
      try {
        const s = await applyPackage(imp.payload, { tables, fileIds, mode });
        imp = null; initUiState();
        toast(mode === 'replace' ? `교체 완료 · ${s.replaced}개 항목${s.files ? ` · 파일 ${s.files}개` : ''}` : `합치기 완료 · 추가 ${s.added} · 갱신 ${s.updated} · 유지 ${s.kept}${s.files ? ` · 파일 ${s.files}개` : ''}`);
        nav.rerender();
      } catch (err) { console.error(err); toast('가져오기에 실패했어요: ' + err.message); }
      el.disabled = false;
    },
  },
};
