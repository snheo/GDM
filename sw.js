// 오프라인용 서비스 워커. 한 번 열어 두면 인터넷이 없어도 앱이 열리게 파일을 폰에 저장해 둬요.
// 아래 VERSION 과 FILES 의 자리표시 글자는 배포폴더만들기.bat 이 배포용 sw.js 를 만들 때 진짜 값으로 바꿔요.
// (내 PC 에서 http://localhost 로 쓸 때는 이 파일이 등록되지 않아요.)
const VERSION = '20270101-155112';
const CACHE = 'gdm-app-' + VERSION;
const FONT_CACHE = 'gdm-fonts';
const FILES = [
  "./",
  "./css/base.css",
  "./css/components.css",
  "./css/game.css",
  "./css/screens.css",
  "./css/tokens.css",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./img/game/baby.webp",
  "./img/game/bear.webp",
  "./img/game/live.webp",
  "./img/game/map.webp",
  "./img/game/old.webp",
  "./img/game/rabbit.webp",
  "./img/game/wedding.webp",
  "./img/game/work.webp",
  "./img/splash/aaday.jpg",
  "./img/splash/aurora.jpg",
  "./img/splash/basketball.jpg",
  "./img/splash/beach.jpg",
  "./img/splash/cover.jpg",
  "./img/splash/dance.jpg",
  "./img/splash/departure.jpg",
  "./img/splash/joshua.jpg",
  "./img/splash/park.jpg",
  "./img/splash/warner.jpg",
  "./img/splash/wedding.jpg",
  "./index.html",
  "./js/aaday-board.js",
  "./js/components/columnFilter.js",
  "./js/components/expenseTable.js",
  "./js/components/fab.js",
  "./js/components/filmEditor.js",
  "./js/components/filmPlayer.js",
  "./js/components/header.js",
  "./js/components/mapKey.js",
  "./js/components/missionBlock.js",
  "./js/components/photoViewer.js",
  "./js/components/planSheet.js",
  "./js/components/rangePicker.js",
  "./js/components/regionDays.js",
  "./js/components/regionFilter.js",
  "./js/components/segment.js",
  "./js/components/side.js",
  "./js/components/splash.js",
  "./js/components/tabbar.js",
  "./js/components/videoMaker.js",
  "./js/config.js",
  "./js/db.js",
  "./js/extra-content.js",
  "./js/film/base.js",
  "./js/film/kinds.js",
  "./js/film/project.js",
  "./js/film/record.js",
  "./js/film/temp.js",
  "./js/film/templates.js",
  "./js/film/worldmap.js",
  "./js/icons.js",
  "./js/lib/boardLayout.js",
  "./js/lib/chipbar.js",
  "./js/lib/crypto.js",
  "./js/lib/expense.js",
  "./js/lib/extra.js",
  "./js/lib/image.js",
  "./js/lib/journal.js",
  "./js/lib/links.js",
  "./js/lib/missions.js",
  "./js/lib/mp4.js",
  "./js/lib/nights.js",
  "./js/lib/openFile.js",
  "./js/lib/parse.js",
  "./js/lib/plans.js",
  "./js/lib/rates.js",
  "./js/lib/regions.js",
  "./js/lib/sortable.js",
  "./js/lib/tabs.js",
  "./js/lib/tickets.js",
  "./js/lib/transfer.js",
  "./js/lib/tripdays.js",
  "./js/lib/uistate.js",
  "./js/lib/video.js",
  "./js/lib/weather.js",
  "./js/main.js",
  "./js/map/gmap.js",
  "./js/map/mapview.js",
  "./js/map/simulation.js",
  "./js/nav.js",
  "./js/reel/draw.js",
  "./js/reel/project.js",
  "./js/reel/show.js",
  "./js/reel/stage.js",
  "./js/router.js",
  "./js/screens/checklist.js",
  "./js/screens/expense.js",
  "./js/screens/extra.js",
  "./js/screens/film.js",
  "./js/screens/home.js",
  "./js/screens/index.js",
  "./js/screens/journal.js",
  "./js/screens/map.js",
  "./js/screens/mission.js",
  "./js/screens/more.js",
  "./js/screens/outfit.js",
  "./js/screens/plan.js",
  "./js/screens/recs.js",
  "./js/screens/reel.js",
  "./js/screens/settings.js",
  "./js/screens/stay.js",
  "./js/screens/summary.js",
  "./js/screens/sync.js",
  "./js/screens/timeline.js",
  "./js/screens/transport.js",
  "./js/screens/vault.js",
  "./js/screens/weather.js",
  "./js/screens/welcome.js",
  "./js/seed.js",
  "./js/store.js",
  "./js/ui.js",
  "./js/utils.js",
  "./js/version.js",
  "./manifest.webmanifest"
];

self.addEventListener('install', (e) => {
  // 'reload': 브라우저가 잠깐 기억해 둔 예전 파일 말고 서버의 새 파일을 저장해요 (연달아 배포해도 섞이지 않게)
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('gdm-app-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // 앱 파일: 저장된 것을 먼저 쓰고, 없으면 인터넷에서 받아요
  if (url.origin === location.origin) {
    e.respondWith(
      caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      }).catch(() => (req.mode === 'navigate' ? caches.match('./index.html') : Response.error()))),
    );
    return;
  }

  // 글꼴: 저장된 것을 먼저 보여주고, 뒤에서 새로 받아 둬요
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(
      caches.open(FONT_CACHE).then((c) => c.match(req).then((hit) => {
        const net = fetch(req).then((res) => { c.put(req, res.clone()); return res; }).catch(() => hit);
        return hit || net;
      })),
    );
  }
});
