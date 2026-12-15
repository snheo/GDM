// 더보기: 하단 탭에 없는 기능으로 가는 메뉴
import { ic } from '../icons.js';
import { header } from '../components/header.js';

const MENU = [
  ['plan', 'plus', '여행 계획 입력', '쉽게 일정 만들기'],
  ['transport', 'train', '교통', '비행기·기차 시간, 경로 추천'],
  ['stay', 'bed', '숙소', '체크인·아웃, 위치, 정보'],
  ['checklist', 'check', '체크리스트', '장소별·날씨별·서류'],
  ['expense', 'wallet', '지출 기록', '가계부와 당일 환율'],
  ['weather', 'sun', '날씨', '실시간과 예보'],
  ['journal', 'book', '여행 기록', '일기·사진·추억 영상'],
  ['sync', 'sync', '데이터 관리', '암호화 내보내기 · 가져오기'],
];

export default {
  id: 'more', tab: 'more',
  async render() {
    return `${header('더보기', { back: null })}<div class="stack">${MENU.map(([id, icon, title, desc]) =>
      `<button class="card row" data-go="${id}"><span class="ibox">${ic(icon)}</span><div class="grow"><b>${title}</b><div class="tiny muted">${desc}</div></div>${ic('chev')}</button>`).join('')}</div>`;
  },
};
