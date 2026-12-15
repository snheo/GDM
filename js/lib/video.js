// 추억 영상 만들기: 사진(또는 색 배경)과 문구를 캔버스에 차례로 그리면서 녹화해요.
// 결과는 webm 영상 파일이에요. 브라우저가 녹화(MediaRecorder)를 지원해야 해요.

const W = 640, H = 360, SLIDE_MS = 1600;

export const canRecord = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);

// slides: [{ img?: ImageBitmap, hue: number, caption: string }]
// canvas: 화면에 보여줄 캔버스, onProgress(0~1)
export function makeVideo({ title, slides, canvas, onProgress }) {
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const stream = canvas.captureStream(30);
  const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 2_500_000 } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);

  const frames = [{ title, hue: 190, caption: '' }, ...slides, { title: '다녀왔어요', hue: 20, caption: '' }];
  const total = frames.length * SLIDE_MS;

  function draw(frame, t) { // t: 0~1 (슬라이드 안에서의 진행)
    const grad = g.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, `hsl(${frame.hue} 50% 50%)`); grad.addColorStop(1, `hsl(${frame.hue + 35} 55% 28%)`);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    if (frame.img) { // 천천히 확대되는 효과
      const z = 1 + t * 0.06; const r = Math.max(W / frame.img.width, H / frame.img.height) * z;
      const w = frame.img.width * r, h = frame.img.height * r;
      g.drawImage(frame.img, (W - w) / 2, (H - h) / 2, w, h);
    }
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, H - 80, W, 80);
    g.fillStyle = '#fff'; g.textBaseline = 'middle';
    if (frame.title) { g.font = '400 44px "Do Hyeon", sans-serif'; g.textAlign = 'center'; g.fillText(frame.title, W / 2, H / 2); }
    if (frame.caption) { g.font = '400 28px "Do Hyeon", sans-serif'; g.textAlign = 'left'; g.fillText(frame.caption, 28, H - 40); }
    const fade = Math.min(1, t * 6, (1 - t) * 6); // 슬라이드 사이 부드럽게
    g.fillStyle = `rgba(0,0,0,${(1 - fade) * 0.7})`; g.fillRect(0, 0, W, H);
  }

  return new Promise((resolve, reject) => {
    rec.onerror = () => reject(new Error('녹화 중 문제가 생겼어요.'));
    rec.onstop = () => resolve(new Blob(chunks, { type: mime || 'video/webm' }));
    rec.start();
    const t0 = performance.now();
    (function tick(now) {
      const el = now - t0;
      if (el >= total) { onProgress?.(1); rec.stop(); return; }
      const i = Math.floor(el / SLIDE_MS);
      draw(frames[i], (el % SLIDE_MS) / SLIDE_MS);
      onProgress?.(el / total);
      requestAnimationFrame(tick);
    })(t0);
  });
}
