// 여행 영상을 파일로 만들기. 노래를 틀면서 화면을 그대로 녹화해요. 그래서 영상 길이만큼 걸려요. 휴대폰 밖으로 나가지 않아요.
import { W, H } from './base.js';
import { TYPES } from '../lib/video.js';
import { fixMp4 } from '../lib/mp4.js';

const FILM_TYPES = ['video/mp4;codecs=avc1.4D401F,mp4a.40.2', 'video/mp4;codecs=avc1.42E01F,mp4a.40.2', ...TYPES];

export async function recordFilm({ canvas, film, song, audio, signal, onProgress, from = 0, to = film.end }) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d', { alpha: false });
  const dest = audio.createMediaStreamDestination(), volume = audio.createGain();
  let music = null;
  if (song) {
    let buffer;
    try { buffer = await audio.decodeAudioData(await song.arrayBuffer()); } catch { throw new Error('이 노래 파일은 읽을 수 없어요. mp3 나 m4a 파일을 골라 주세요.'); }
    music = audio.createBufferSource(); music.buffer = buffer; music.connect(volume).connect(dest);
  }
  await Promise.race([audio.resume(), new Promise((r) => setTimeout(r, 1500))]);
  if (audio.state !== 'running') throw new Error('소리를 켤 수 없어요. 다시 한번 눌러 주세요.');
  const silence = audio.createConstantSource(); // 소리 트랙이 비면 녹화가 멈춰서 무음을 계속 흘려요
  silence.offset.value = 0; silence.connect(dest); silence.start();

  let at = film.sceneAt(from).idx;
  await film.load([at, at + 1, at + 2]);
  film.render(g, from);

  const stream = canvas.captureStream(30);
  dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const mimeType = FILM_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), videoBitsPerSecond: 6_000_000, audioBitsPerSecond: 192_000 });
  const chunks = [];
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise((resolve, reject) => { recorder.onstop = resolve; recorder.onerror = (e) => reject(e.error || new Error('녹화하지 못했어요.')); });

  // 다른 앱으로 가면 화면을 그릴 수 없어서, 돌아올 때까지 노래와 녹화를 같이 멈춰요
  const onHide = () => {
    if (document.hidden) { if (recorder.state === 'recording') recorder.pause(); audio.suspend(); } else audio.resume().then(() => { if (recorder.state === 'paused') recorder.resume(); });
  };
  // 다음 장면의 사진을 아직 못 읽었으면 노래와 녹화를 같이 멈추고 기다려요
  let holding = false;
  const hold = async (i) => {
    holding = true;
    if (recorder.state === 'recording') recorder.pause();
    await audio.suspend(); await film.load([i]);
    if (!document.hidden && !signal.aborted) { await audio.resume(); if (recorder.state === 'paused') recorder.resume(); }
    holding = false;
  };
  recorder.start(1000);
  const t0 = audio.currentTime + 0.05;
  music?.start(t0, from);
  volume.gain.setValueAtTime(1, t0 + Math.max(0, to - from - 1.5));
  volume.gain.linearRampToValueAtTime(0, t0 + to - from);
  document.addEventListener('visibilitychange', onHide);
  try {
    await new Promise((resolve, reject) => {
      const step = () => {
        try {
          if (signal.aborted) { clearInterval(id); resolve(); return; }
          if (holding || audio.state !== 'running') { film.playVideos(null, false); return; }
          const T = from + Math.max(0, audio.currentTime - t0); // 시간은 노래에 맞춰요. 그리기가 늦어도 노래와 어긋나지 않아요
          const next = film.sceneAt(T).idx;
          if (!film.ready(next)) { hold(next); return; }
          const s = film.render(g, Math.min(T, to - 0.01));
          film.playVideos(s, true);
          if (s.idx !== at) { at = s.idx; film.load([at, at + 1, at + 2]); film.release([at - 1, at, at + 1, at + 2]); }
          onProgress?.(T, to);
          if (T >= to) { clearInterval(id); resolve(); }
        } catch (err) { clearInterval(id); reject(err); }
      };
      const id = setInterval(step, 1000 / 30);
      step();
    });
  } finally {
    document.removeEventListener('visibilitychange', onHide);
    if (recorder.state !== 'inactive') recorder.stop();
    try { music?.stop(); } catch { /* 이미 끝남 */ }
    silence.stop(); film.playVideos(null, false);
    stream.getTracks().forEach((t) => t.stop());
  }
  if (signal.aborted) return null;
  await stopped;
  const type = (recorder.mimeType || mimeType || 'video/webm').split(';')[0];
  return { blob: await fixMp4(new Blob(chunks, { type })), type, ext: type === 'video/mp4' ? 'mp4' : 'webm', skipped: 0 };
}
