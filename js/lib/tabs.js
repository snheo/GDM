// 하단 메뉴바 구성. 앞의 4칸은 설정에서 바꿀 수 있고, 마지막 칸은 항상 "더보기"예요.
// 기기마다 다르게 쓸 수 있게 이 기기의 localStorage 에만 저장해요.

import { extraOpen, filmOn } from './extra.js';

// [화면 id, 이름, 아이콘, 더보기에서 보여줄 설명]
export const MENU_ITEMS = [
  ['home', '홈', 'home', '오늘 할 일과 남은 날'],
  ['timeline', '일정', 'cal', '날짜별 일정 타임라인'],
  ['summary', '일정 요약', 'table', '달력과 표로 한눈에'],
  ['map', '지도', 'map', '경로와 장소를 지도에서'],
  ['recs', '추천', 'star', '맛집·카페·쇼핑·관광지'],
  ['expense', '지출 기록', 'wallet', '가계부와 당일 환율'],
  ['vault', '보관함', 'folder', '예약·서류 보관'],
  ['mission', '미션', 'flag', '날짜별로 찍을 사진·동영상'],
  ['outfit', '코디', 'shirt', '날짜별로 입을 옷 사진'],
  ['plan', '여행 계획 입력', 'plus', '쉽게 일정 만들기'],
  ['transport', '교통', 'train', '비행기·기차 시간, 경로 추천'],
  ['stay', '숙소', 'bed', '체크인·아웃, 위치, 정보'],
  ['checklist', '체크리스트', 'check', '장소별·날씨별·서류'],
  ['weather', '날씨', 'sun', '실시간과 예보'],
  ['journal', '여행 기록', 'book', '사진·글 기록과 동영상'],
  ['film', '여행 영상', 'film', '템플릿에 사진과 글을 넣어 영상 만들기'],
  ['sync', '데이터 관리', 'sync', '암호화 내보내기 · 가져오기'],
];
// 지금 고를 수 있는 메뉴. 여행 영상은 관리자 창에서 켰을 때만 나와요
export const menuList = () => MENU_ITEMS.filter(([id]) => id !== 'film' || filmOn());
// 때가 되어 나타난 메뉴. 없으면 null
export const extraItem = () => { const x = extraOpen(); return x ? ['extra', x.name, x.icon, x.slogan] : null; };
export const menuItem = (id) => (id === 'extra' ? extraItem() : menuList().find((m) => m[0] === id));

export const DEFAULT_TABS = ['home', 'timeline', 'expense', 'journal'];
// 저장 이름을 바꾸면 모든 기기가 새 기본 구성에서 다시 시작해요
const KEY = 'tabs2';

export function barTabs() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (Array.isArray(v) && v.length === DEFAULT_TABS.length && new Set(v).size === v.length && v.every(menuItem)) return v;
  } catch { /* 저장소를 못 쓰는 환경 */ }
  return DEFAULT_TABS;
}

// 지금 하단에 실제로 보이는 구성. 때가 된 메뉴가 있으면 4번째 칸을 차지해요. (설정에 저장한 구성은 그대로)
export function shownTabs() {
  const tabs = barTabs();
  return extraOpen() ? [...tabs.slice(0, 3), 'extra'] : tabs;
}

export function setBarTabs(ids) {
  try { localStorage.setItem(KEY, JSON.stringify(ids)); } catch { /* 무시 */ }
}
