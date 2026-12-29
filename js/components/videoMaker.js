// "동영상 만들기" 창: 날짜 범위와 노래를 고르면, 여행 기록 카드를 날짜 순서대로 이어 붙여요.
// 카드마다 제목 → 사진·동영상 → 내용 순서이고, 카드에서 체크한 것만 넣어요.
import { db } from '../db.js';
import { ic } from '../icons.js';
import { sheet, toast } from '../ui.js';
import { cardsByDate, mediaOf } from '../lib/journal.js';
import { canMakeVideo, makeVideo, roughSeconds } from '../lib/video.js';
import { download, esc, md, dow } from '../utils.js';

export const SONG_ID = 'video-song';

async function collect(date) { // date 가 없으면 전체
  const scenes = [];
  let cards = 0, photos = 0, clips = 0;
  for (const card of cardsByDate(date)) {
    const before = scenes.length;
    if (card.useTitle !== false && card.title) scenes.push({ type: 'title', title: card.title });
    if (card.usePhoto !== false) {
      for (const m of mediaOf(card.id)) {
        const f = m.fileId ? await db.get('files', m.fileId) : null;
        if (!f) continue;
        scenes.push({ type: m.video ? 'video' : 'photo', blob: f.blob });
        if (m.video) clips++; else photos++;
      }
    }
    if (card.useContent !== false && card.content) scenes.push({ type: 'text', text: card.content });
    if (scenes.length > before) cards++;
  }
  return { scenes, cards, photos, clips };
}

export async function openVideoMaker(date) {
  let range = 'all', picked = await collect(), song = await db.get('files', SONG_ID);
  const summary = () => {
    if (!picked.scenes.length) return '넣을 것이 없어요. 기록을 추가하거나 체크를 켜 주세요.';
    const sec = roughSeconds(picked.scenes);
    return `카드 ${picked.cards}장 · 사진 ${picked.photos}장 · 동영상 ${picked.clips}개<br>길이 약 ${sec < 60 ? `${sec}초` : `${Math.floor(sec / 60)}분 ${sec % 60}초`}${picked.clips ? ' + 동영상 길이' : ''}. 만드는 데도 그만큼 걸려요.`;
  };
  const body = () => `<div class="row sp" style="margin-bottom:10px"><b style="font-size:16px">동영상 만들기</b><button class="xbtn" data-action="close" aria-label="닫기">${ic('x')}</button></div>
    <div class="stack" style="gap:12px">
      <div class="seg" role="group" aria-label="넣을 날짜"><button data-action="range" data-v="all" aria-pressed="${range === 'all'}">전체 날짜</button><button data-action="range" data-v="day" aria-pressed="${range === 'day'}">${md(date)}(${dow(date)}) 만</button></div>
      <div class="row sp"><div class="grow"><b class="small">노래</b><div class="tiny muted">${song ? esc(song.name) : '고르지 않으면 동영상 원래 소리만 나와요'}</div></div>
        <label class="btn sm line" for="v-song" style="cursor:pointer">${ic('file', 'sm')}${song ? '바꾸기' : '노래 고르기'}</label><input id="v-song" type="file" accept="audio/*,.mp3,.m4a,.wav" hidden data-change="song">
        ${song ? `<button class="xbtn" data-action="no-song" aria-label="노래 빼기">${ic('x', 'sm')}</button>` : ''}</div>
      <div class="card flat small" style="line-height:1.7">${summary()}</div>
      ${canMakeVideo() ? `<button class="btn block" data-action="make" ${picked.scenes.length ? '' : 'disabled'}>${ic('play', 'sm')}만들기 시작</button>` : '<div class="small muted">이 브라우저에서는 동영상을 만들 수 없어요. 크롬이나 사파리 최신 버전에서 열어 주세요.</div>'}
    </div>`;

  const draw = () => sheet.open(body(), handlers);
  const handlers = {
    actions: {
      async range(el) { range = el.dataset.v; picked = await collect(range === 'day' ? date : null); draw(); },
      async 'no-song'() { await db.delete('files', SONG_ID); song = null; draw(); },
      make() {
        // 소리 장치는 버튼을 누른 바로 그때 만들어야 아이폰에서도 소리가 들어가요
        const audio = new (window.AudioContext || window.webkitAudioContext)();
        audio.resume();
        sheet.close();
        const scenes = picked.scenes, blob = song?.blob || null;
        openRecorder({ audio, name: `travel-${range === 'day' ? date : 'all'}`, make: ({ canvas, signal, step }) => makeVideo({ canvas, scenes, song: blob, audio, signal, onProgress: (n, total) => step(`장면 ${n} / ${total}`) }) });
      },
    },
    changes: {
      async song(el) {
        const file = el.files[0];
        if (!file) return;
        song = { id: SONG_ID, name: file.name, type: file.type, size: file.size, blob: file, updatedAt: Date.now() };
        try { await db.put('files', song); } catch { toast('노래를 저장하지 못했어요. 이번에만 써요.'); }
        draw();
      },
    },
  };
  draw();
}

// 만드는 동안과 다 만든 뒤의 화면. make({ canvas, signal, step }) 가 { blob, type, ext, skipped } 를 돌려줘요. wide 는 가로 영상
export async function openRecorder({ audio, name: base, make, wide = false }) {
  const stop = new AbortController();
  const el = document.createElement('div');
  el.className = wide ? 'vmake wide' : 'vmake';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', '동영상 만들기');
  el.innerHTML = `<canvas></canvas><div class="vinfo"><b>만드는 중…</b><div class="small" data-v="step">준비하고 있어요</div><div class="tiny">화면을 켠 채로 이 화면에서 기다려 주세요</div></div><button class="btn line" data-v="close">취소</button>`;
  document.getElementById('app').appendChild(el);
  let lock = null, url = '';
  const close = () => {
    stop.abort();
    window.removeEventListener('hashchange', close);
    lock?.release().catch(() => {});
    if (url) URL.revokeObjectURL(url);
    el.remove();
  };
  window.addEventListener('hashchange', close); // 뒤로가기를 누르면 그만둬요
  el.querySelector('[data-v="close"]').addEventListener('click', close);
  navigator.wakeLock?.request('screen').then((l) => { if (stop.signal.aborted) l.release(); else lock = l; }).catch(() => {});

  try {
    const out = await make({ canvas: el.querySelector('canvas'), signal: stop.signal, step: (msg) => { el.querySelector('[data-v="step"]').textContent = msg; } });
    if (!out) return;
    const name = `${base}.${out.ext}`;
    url = URL.createObjectURL(out.blob);
    const file = new File([out.blob], name, { type: out.type });
    const canShare = navigator.canShare?.({ files: [file] });
    el.innerHTML = `<video src="${url}" controls playsinline></video>
      <div class="vinfo"><b>다 만들었어요</b><div class="tiny"><span data-v="len"></span>${(out.blob.size / 1024 / 1024).toFixed(1)} MB · ${out.ext}${out.skipped ? ` · 읽지 못한 ${out.skipped}개는 뺐어요` : ''}<br>저장하지 않고 닫으면 사라져요</div></div>
      <div class="row" style="gap:8px">${canShare ? '<button class="btn" data-v="share">공유·사진앱에 저장</button>' : ''}<button class="btn ${canShare ? 'line' : ''}" data-v="save">${ic('download', 'sm')}파일로 저장</button><button class="btn line" data-v="close">닫기</button></div>`;
    el.querySelector('video').addEventListener('loadedmetadata', (e) => { // 저장하기 전에 길이를 확인할 수 있게
      const sec = Math.round(e.target.duration);
      if (Number.isFinite(sec)) el.querySelector('[data-v="len"]').textContent = `길이 ${sec < 60 ? '' : `${Math.floor(sec / 60)}분 `}${sec % 60}초 · `;
    });
    el.querySelector('[data-v="save"]').addEventListener('click', () => download(out.blob, name));
    el.querySelector('[data-v="share"]')?.addEventListener('click', () => navigator.share({ files: [file] }).catch(() => {}));
    el.querySelector('[data-v="close"]').addEventListener('click', close);
  } catch (err) {
    console.error(err);
    close(); toast(err.message || '동영상을 만들지 못했어요');
  } finally {
    lock?.release().catch(() => {}); lock = null;
    audio.close().catch(() => {});
  }
}
