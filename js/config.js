// 앱 전체에서 쓰는 "설정값 모음". 장소 종류, 예약 상태 이름, 테이블 이름 등을 여기서 한 번에 관리해요.

export const APP_NAME = '길동무';
export const DATA_VERSION = 1; // 데이터 구조 버전. 구조가 바뀌면 올리고, 불러올 때 변환해요.

// ---- 지금 날짜·시간 ----
// 주소 뒤에 ?now=2027-01-05T14:00 을 붙이면 "그 시각인 것처럼" 미리 볼 수 있어요. (여행 중 화면 확인용)
export function getNow() {
  let d = new Date();
  try {
    const q = new URLSearchParams(location.search).get('now');
    if (q && !Number.isNaN(new Date(q).getTime())) d = new Date(q);
  } catch { /* 무시 */ }
  const p = (n) => String(n).padStart(2, '0');
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

// 여행 기준으로 오늘이 어디인지: { state: 'before'|'during'|'after', dday, dayNo }
export function tripPhase(trip) {
  const now = getNow().date;
  const ms = (iso) => { const [y, m, d] = iso.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  const diff = Math.round((ms(trip.start) - ms(now)) / 86400000);
  if (diff > 0) return { state: 'before', dday: diff, dayNo: null };
  const day = trip.days.find((x) => x.date === now);
  if (day) return { state: 'during', dday: 0, dayNo: day.n };
  return ms(now) > ms(trip.end) ? { state: 'after', dday: diff, dayNo: null } : { state: 'during', dday: 0, dayNo: null };
}

// 장소 종류와 아이콘
export const KINDS = [
  { key: 'sight',  label: '구경',  icon: 'flag' },
  { key: 'food',   label: '식사',  icon: 'food' },
  { key: 'train',  label: '이동',  icon: 'train' },
  { key: 'flight', label: '비행',  icon: 'plane' },
  { key: 'stay',   label: '숙소',  icon: 'bed' },
  { key: 'shop',   label: '쇼핑',  icon: 'bag' },
  { key: 'walk',   label: '산책',  icon: 'walk' },
];
export const KIND_ICON = Object.fromEntries(KINDS.map((k) => [k.key, k.icon]));

// 예약 상태 (일정 카드에 작은 표시로 보여요)
export const RES = [
  { key: '',      label: '해당 없음' },
  { key: 'done',  label: '예약 완료' },
  { key: 'need',  label: '예약 필요' },
  { key: 'rec',   label: '예약 권장' },
  { key: 'check', label: '확인 필요' },
];
export const STARS = [
  { key: '',     label: '해당 없음' },
  { key: 'must', label: '필수 (★)' },
];

// 내보내기/가져오기 대상 테이블과 한글 이름 (files 는 따로 "첨부 파일"로 다뤄요)
export const TABLE_LABELS = {
  trips: '여행 정보', plans: '일정', transports: '교통', stays: '숙소', vault: '보관함',
  checklist: '체크리스트', expenses: '지출', journal: '여행 기록', photos: '사진·동영상 목록', recs: '추천', settings: '설정',
};
export const EXPORTABLE = Object.keys(TABLE_LABELS);

export const EXPENSE_CATS = { 교통: '#2F6FDE', 식비: '#E0912B', 관광: '#0B9A8E', 쇼핑: '#C0558A', 기타: '#7B8A8D' };
export const CURRENCIES = ['CAD', 'USD', 'KRW'];
export const PAY_METHODS = ['카드', '현금'];
export const REC_CATS = ['음식', '카페', '쇼핑', '관광지', '기타'];
