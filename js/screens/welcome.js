// 처음 화면: 아직 여행 데이터가 없을 때(다른 사람 폰, 새로 설치한 앱) 보여줘요.
// 데이터는 앱에 들어 있지 않고, 한 명이 암호화 파일로 내보내면 여기서 가져와요.
import { store } from '../store.js';
import { ic } from '../icons.js';
import { nav } from '../nav.js';
import { getNow } from '../config.js';

export default {
  id: 'welcome', tab: 'home',

  async render() {
    return `<div class="stack" style="padding-top:28px;gap:18px">
      <section class="hero" style="padding:22px 18px"><div class="eb">${ic('pin', 'sm')}길동무</div><h2 style="font-size:34px">나의 여행 파트너</h2>
        <div class="small" style="opacity:.92;margin-top:6px">일정 · 교통 · 숙소 · 지도 · 체크리스트 · 지출 · 기록을 한곳에서. 인터넷이 없어도 열려요.</div></section>
      <section class="card"><b>이미 만들어진 여행이 있어요</b>
        <div class="small muted" style="margin:6px 0 12px">함께 가는 사람이 보내준 암호화 파일(.gildongmu)과 비밀번호가 있으면 같은 화면을 만들 수 있어요.</div>
        <button class="btn block" data-go="sync">${ic('upload', 'sm')}파일 가져오기</button></section>
      <section class="card"><b>새 여행을 직접 만들래요</b>
        <div class="small muted" style="margin:6px 0 12px">이름과 날짜만 정하면 바로 일정을 적을 수 있어요.</div>
        <button class="btn line block" data-action="new-trip">${ic('plus', 'sm')}새 여행 만들기</button></section>
      <div class="card flat small">${ic('shield', 'sm')} 여행 데이터는 이 기기 안에만 저장돼요. 서버로 올라가지 않아요.</div>
    </div>`;
  },

  actions: {
    async 'new-trip'() {
      const today = getNow().date;
      await store.save('trips', {
        id: 'trip-' + Date.now(), name: '새 여행', start: today, end: today, cities: '', budget: null, currency: 'multi',
        members: [{ name: '나', color: '#E0A030' }],
        days: [{ n: 1, date: today, city: '', title: '첫째 날', wx: 'sun', hi: null, lo: null, photo: '', celebrate: '', note: '', photoDone: false, celebrateDone: false }],
      });
      nav.go('plan');
    },
  },
};
