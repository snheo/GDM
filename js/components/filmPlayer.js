// 여행 영상 전체를 노래와 함께 미리 보는 창. 저장된 사진을 작게 읽어서 가볍게 돌려요.
import { createFilm, loadFonts } from '../film/project.js';
import { W, H } from '../film/base.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// box: <canvas>, [data-v="play"] 버튼, <input type="range">, [data-v="time"] 이 들어 있는 칸
export function startPlayer(box, have, song) {
  const canvas = box.querySelector('canvas'), btn = box.querySelector('[data-v="play"]'), bar = box.querySelector('input'), time = box.querySelector('[data-v="time"]');
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { alpha: false }), film = createFilm(have, 720);
  const url = song ? URL.createObjectURL(song.blob) : '', audio = song ? new Audio(url) : null;
  let T = 0, poster = true, playing = false, at = -1, last = 0, drawn = 0, closed = false;
  bar.max = film.end;

  const near = (i) => [i, i + 1, i + 2];
  const show = () => {
    const s = film.render(g, Math.min(T, film.end - 0.01));
    if (s.idx !== at) { at = s.idx; film.release([at - 1, ...near(at)]); film.load(near(at)).then(() => { if (!closed && !playing) film.render(g, Math.min(poster ? 3.6 : T, film.end - 0.01)); }); }
    bar.value = T; time.textContent = `${clock(T)} / ${clock(film.end)}`;
    return s;
  };
  const setPlaying = (on) => { playing = on; box.classList.toggle('on', on); btn.setAttribute('aria-label', on ? '멈추기' : '재생'); if (!on) { audio?.pause(); film.playVideos(null, false); } };
  const step = (now) => {
    if (closed || !playing) return;
    if (!canvas.isConnected) { stop(); return; }
    if (audio && !audio.paused && !audio.error) T = audio.currentTime; else if (!audio || audio.error) T += Math.min(0.2, (now - last) / 1000);
    last = now;
    if (T >= film.end) { T = 0; setPlaying(false); show(); return; }
    if (now - drawn > 30) { drawn = now; film.playVideos(show(), true); }
    requestAnimationFrame(step);
  };
  btn.addEventListener('click', () => {
    if (playing) { setPlaying(false); return; }
    poster = false; setPlaying(true); last = performance.now();
    if (audio) { audio.currentTime = T; audio.play().catch(() => {}); }
    requestAnimationFrame(step);
  });
  bar.addEventListener('input', () => { poster = false; T = Math.min(Number(bar.value), film.end - 0.05); if (audio) audio.currentTime = T; show(); });

  (async () => {
    await Promise.all([loadFonts(film.scenes), film.load(near(0))]);
    if (closed) return;
    show(); film.render(g, 3.6); // 첫 화면은 제목이 다 나온 모습으로
  })();

  function stop() { if (closed) return; if (playing) setPlaying(false); closed = true; film.dispose(); if (url) URL.revokeObjectURL(url); }
  return { stop, pause: () => { if (playing) setPlaying(false); } };
}
