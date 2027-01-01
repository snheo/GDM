// 화면 목록. 새 화면을 만들면 여기에 한 줄만 추가하면 돼요.
import home from './home.js';
import timeline from './timeline.js';
import map from './map.js';
import transport from './transport.js';
import stay from './stay.js';
import vault from './vault.js';
import checklist from './checklist.js';
import expense from './expense.js';
import weather from './weather.js';
import journal from './journal.js';
import plan from './plan.js';
import sync from './sync.js';
import more from './more.js';
import welcome from './welcome.js';
import settings from './settings.js';
import mission from './mission.js';
import extra from './extra.js';
import summary from './summary.js';
import recs from './recs.js';
import film from './film.js';
import reel from './reel.js';
import outfit from './outfit.js';

export const SCREENS = { home, timeline, map, transport, stay, vault, checklist, expense, weather, journal, plan, sync, more, welcome, settings, mission, extra, summary, recs, film, reel, outfit };

// 데스크톱 왼쪽 패널에 보이는 화면 바로가기 목록 [id, 이름, 아이콘]
export const SCREEN_LIST = [
  ['home', '홈', 'home'], ['timeline', '일정 타임라인', 'cal'], ['summary', '일정 요약', 'table'], ['map', '지도', 'map'], ['recs', '추천', 'star'], ['transport', '교통', 'train'],
  ['stay', '숙소', 'bed'], ['vault', '보관함', 'folder'], ['checklist', '체크리스트', 'check'], ['expense', '지출 기록', 'wallet'],
  ['weather', '날씨', 'sun'], ['journal', '여행 기록', 'book'], ['film', '여행 영상', 'film'], ['plan', '여행 계획 입력', 'plus'], ['sync', '데이터 관리', 'sync'], ['settings', '설정', 'gear'], ['mission', '미션', 'flag'], ['outfit', '코디', 'shirt'],
];
