// 구글 지도 키 안내 카드와 입력 창. 키는 이 기기에만 저장돼요 (앱 코드에는 넣지 않아요).
import { store } from '../store.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { mapsKey, mapsProblem } from '../map/gmap.js';
import { esc, formValues } from '../utils.js';

const DEMO_KEY_URL = 'https://mapsplatform.google.com/maps-demo-key/';

// 지도 아래에 붙는 안내. 화면의 actions 에 gkey() { openMapKey(); } 를 연결해요.
export function mapKeyNote() {
  const btn = (label) => `<button class="btn sm" data-action="gkey" style="margin-top:8px">${label}</button>`;
  if (!mapsKey()) return `<div class="card flat small">지금은 대략 위치를 그린 예시 그림이에요. 구글 지도 키를 넣으면 진짜 구글 지도 위에 일정을 올려요.<br>${btn('구글 지도 키 넣기')}</div>`;
  if (mapsProblem() === 'key') return `<div class="card flat small">${ic('alert', 'sm')} 구글이 지도 키를 받아 주지 않아 예시 그림으로 보여요. 키를 확인해 주세요.<br>${btn('지도 키 바꾸기')}</div>`;
  if (mapsProblem() === 'net') return `<div class="card flat small">${ic('wifioff', 'sm')} 인터넷이 안 돼서 예시 그림으로 보여요. 연결되면 구글 지도로 돌아와요.</div>`;
  return `<div style="text-align:right"><button class="btn sm line" data-action="gkey">지도 키 바꾸기</button></div>`;
}

export function openMapKey() {
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">구글 지도 키</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <form data-form="save" class="stack" style="gap:10px">
      <div class="small muted">카드 등록 없이 받는 <a href="${DEMO_KEY_URL}" target="_blank" rel="noopener">체험용 키(Maps Demo Key)</a>는 하루 100번까지 지도를 열 수 있어요.</div>
      <div class="field"><label class="lbl" for="gk">키 붙여넣기 (비우고 저장하면 지워요)</label><input class="inp" id="gk" name="key" value="${esc(mapsKey())}" autocomplete="off" autocapitalize="off" spellcheck="false"></div>
      <button class="btn block" type="submit">저장</button></form>`, {
    forms: {
      async save(form) {
        await store.setSetting('gmapsKey', formValues(form).key.trim());
        sheet.close(); toast('저장했어요. 다시 열게요');
        setTimeout(() => location.reload(), 600); // 지도 프로그램은 키를 바꾸면 다시 불러와야 해요
      },
    },
  });
}
