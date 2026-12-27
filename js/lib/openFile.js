// 첨부 파일(PDF·사진)은 앱 안에서 보여주지 않고 폰에 있는 앱으로 넘겨요. (교통 티켓, 예약 보관함)
// 웹 앱은 앱을 직접 고를 수 없어서: 아이폰은 공유 창, 안드로이드는 내려받은 뒤 "열기", PC 는 새 탭.
// 아이폰은 누른 뒤 늦게 열면 막으므로, 파일은 화면을 그릴 때 미리 읽어 두고 바로 불러 주세요.
import { toast } from '../ui.js';
import { download } from '../utils.js';

export function openFile(f) {
  const ua = navigator.userAgent;
  if (/iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) {
    const file = new File([f.blob], f.name, { type: f.type });
    if (navigator.canShare?.({ files: [file] })) {
      navigator.share({ files: [file] }).catch((e) => { if (e.name !== 'AbortError') toast('열지 못했어요. 한 번 더 눌러 주세요'); });
      return;
    }
  }
  if (/Android/.test(ua)) { download(f.blob, f.name); toast('내려받았어요. "열기"를 눌러 주세요'); return; }
  const u = URL.createObjectURL(f.blob);
  window.open(u, '_blank');
  setTimeout(() => URL.revokeObjectURL(u), 60000);
}
