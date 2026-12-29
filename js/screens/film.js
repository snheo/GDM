// 여행 영상: 정해 둔 구간과 템플릿에 사진·동영상·글을 넣고, 노래와 함께 동영상 파일로 만들어요.
import { db } from '../db.js';
import { ic } from '../icons.js';
import { nav } from '../nav.js';
import { header } from '../components/header.js';
import { sheet, toast } from '../ui.js';
import { SONG_ID, openRecorder } from '../components/videoMaker.js';
import { openFilmEditor, putFiles, range, tellResult } from '../components/filmEditor.js';
import { startPlayer } from '../components/filmPlayer.js';
import { canMakeVideo } from '../lib/video.js';
import { esc } from '../utils.js';
import { W, H } from '../film/base.js';
import { KINDS } from '../film/kinds.js';
import { buildScenes, countSlots, createFilm, editOf, fileIds, loadFonts, plan } from '../film/project.js';
import { recordFilm } from '../film/record.js';

let sec = 0, player = null, song = null, scenes = [], have = new Set(), turn = 0;
const minutes = (s) => `${Math.floor(s / 60)}분 ${Math.floor(s % 60)}초`;
const mine = (s) => s.p.filter((p) => p.mine).length;

function openMake() {
  const { all, done } = countSlots(scenes), any = scenes.some((s) => mine(s));
  sheet.open(`<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">동영상 만들기</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="stack" style="gap:12px">
      <div class="card flat small" style="line-height:1.7">길이 ${minutes(plan().end)} · 가로 영상<br>노래: ${song ? esc(song.name) : '<b>없음</b> (소리 없는 영상이 돼요)'}<br>사진·동영상: ${all}자리 중 ${done}자리를 채웠어요${done < all && any ? `<br>빈 ${all - done}자리는 올린 사진을 다시 써서 채워요` : ''}${any ? '' : '<br><b>올린 사진이 없어서 임시 그림으로 만들어져요</b>'}</div>
      <div class="small muted">노래를 틀면서 녹화하기 때문에 만드는 데 ${minutes(plan().end)} 걸려요. 그동안 화면을 켜 두고 이 앱을 그대로 두세요.</div>
      ${canMakeVideo() ? `<button class="btn block" data-action="make">${ic('play', 'sm')}만들기 시작</button>` : '<div class="small muted">이 브라우저에서는 동영상을 만들 수 없어요. 크롬이나 사파리 최신 버전에서 열어 주세요.</div>'}</div>`, {
    actions: {
      make() {
        const audio = new (window.AudioContext || window.webkitAudioContext)(); // 버튼을 누른 바로 그때 만들어야 아이폰에서도 소리가 들어가요
        audio.resume();
        sheet.close(); player?.pause();
        const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
        openRecorder({ audio, name: 'travel-film', wide: true, make: async ({ canvas, signal, step }) => {
          const film = createFilm(have);
          try {
            await loadFonts(film.scenes);
            return await recordFilm({ canvas, film, song: song?.blob || null, audio, signal, onProgress: (T, end) => step(`${clock(Math.min(T, end))} / ${clock(end)}`) });
          } finally { film.dispose(); }
        } });
      },
    },
  });
}

// 목록의 작은 그림: 그 장면의 한 순간을 그려서 줄여요
async function drawThumbs(root) {
  const my = ++turn, film = createFilm(have, 420), big = document.createElement('canvas');
  big.width = W; big.height = H;
  const g = big.getContext('2d', { alpha: false });
  await loadFonts(film.scenes);
  for (const el of root.querySelectorAll('canvas[data-i]')) {
    const s = film.scenes[Number(el.dataset.i)];
    await film.load([s.idx]);
    if (my !== turn || !el.isConnected) break;
    film.draw(g, s, (s.t1 - s.t0) * 0.8);
    const q = el.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(big, 0, 0, el.width, el.height);
    film.release([]);
  }
  film.dispose();
}

export default {
  id: 'film', tab: 'more',

  async render() {
    const head = header('여행 영상', { back: 'journal' });
    if (!plan()) return `${head}<div class="card stack" style="gap:10px"><b>영상 구성이 아직 없어요</b><div class="small muted">영상의 구간과 기본 글은 개인 정보라서 앱에 들어 있지 않아요. PC에서 내보낸 파일을 '데이터 관리'에서 가져오면 나타나요. (설정 항목 포함)</div><button class="btn block" data-go="sync">${ic('sync', 'sm')}데이터 관리로 가기</button></div>`;
    have = await fileIds(); scenes = buildScenes(have); song = await db.get('files', SONG_ID);
    const { all, done } = countSlots(scenes), sections = plan().sections;
    sec = Math.min(sec, sections.length - 1);
    const list = scenes.filter((s) => s.i === sec), empty = list.flatMap((s) => s.p).filter((p) => !p.mine && !p.optional).length;
    return `${head}<div class="stack">
      <section class="fplay" id="fplay"><canvas></canvas><button class="fbig" data-v="play" aria-label="재생">${ic('play', 'lg')}</button>
        <div class="fbar"><input type="range" min="0" step="0.1" value="0" aria-label="재생 위치"><span class="num tiny" data-v="time"></span></div></section>
      <section class="card stack" style="gap:10px">
        <div class="row sp"><div class="grow"><b class="small">노래</b><div class="tiny muted">${song ? esc(song.name) : '영상에 넣을 노래 파일을 골라 주세요'}</div></div><label class="btn sm line" style="cursor:pointer">${ic('file', 'sm')}${song ? '바꾸기' : '노래 고르기'}<input type="file" accept="audio/*,.mp3,.m4a,.wav" hidden data-change="song"></label></div>
        <div><div class="row sp small"><b>사진·동영상</b><span class="num muted">${done} / ${all}</span></div><div class="bar" style="margin-top:6px"><i style="width:${all ? done / all * 100 : 0}%"></i></div></div>
        <button class="btn block" data-action="make">${ic('film', 'sm')}동영상 만들기</button></section>
      <div class="chips" id="film-secs">${sections.map((x, i) => { const c = countSlots(scenes.filter((s) => s.i === i)); return `<button class="chip" data-action="sec" data-i="${i}" aria-pressed="${i === sec}">${esc(x.name)}<small class="num">${c.done}/${c.all}</small></button>`; }).join('')}</div>
      <div class="row sp"><span class="small muted num">${range({ t0: list[0].t0, t1: list.at(-1).t1 })} · 템플릿 ${list.length}개</span>${empty ? `<label class="btn sm soft" style="cursor:pointer">${ic('camera', 'sm')}빈 자리에 한꺼번에<input type="file" accept="image/*,video/*" multiple hidden data-change="fill"></label>` : ''}</div>
      ${list.map((s) => `<button class="card fscene" data-action="edit" data-i="${s.idx}"><canvas width="320" height="180" data-i="${s.idx}"></canvas><span class="grow"><b>${s.no} ${esc(KINDS[s.type][0])}</b><span class="tiny muted">${range(s)}</span><span class="tiny ftext">${esc((KINDS[s.type][2].map(([k]) => s[k]).find(Boolean) || '글 없음').replace(/\n/g, ' '))}${Object.keys(editOf(s.id).t || {}).length ? ' <i>고침</i>' : ''}</span></span><span class="pill ${mine(s) ? '' : 'gray'} num">${mine(s)}/${s.p.length}</span></button>`).join('')}
    </div>`;
  },

  mount(el) {
    const box = el.querySelector('#fplay');
    if (!box) return;
    player = startPlayer(box, have, song);
    drawThumbs(el);
    el.querySelector('#film-secs [aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' });
  },
  unmount() { player?.stop(); player = null; turn++; },

  actions: {
    sec(el) { sec = Number(el.dataset.i); nav.rerender(); },
    edit(el) { player?.pause(); openFilmEditor(Number(el.dataset.i), () => { if (location.hash === '#/film') nav.rerender(); }); },
    make: openMake,
  },
  changes: {
    async song(el) {
      const file = el.files[0];
      if (!file) return;
      try { await db.put('files', { id: SONG_ID, name: file.name, type: file.type, size: file.size, blob: file, updatedAt: Date.now() }); } catch { toast('노래를 저장하지 못했어요. 저장 공간을 확인해 주세요.'); return; }
      nav.rerender();
    },
    async fill(el) {
      const files = [...el.files];
      if (!files.length) return;
      const targets = scenes.filter((s) => s.i === sec).flatMap((s) => s.p.filter((p) => !p.mine && !p.optional).map((p) => ({ scene: s, n: p.n })));
      const label = el.closest('label');
      el.disabled = true;
      tellResult(await putFiles(files, targets, (n, all) => { label.firstChild.nextSibling.textContent = `넣는 중 ${n} / ${all}`; }));
      nav.rerender();
    },
  },
};
