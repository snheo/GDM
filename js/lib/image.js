export const VIDEO_MAX = 100 * 1024 * 1024; // 저장 공간과 내보내기를 생각해 동영상 하나는 100MB 까지

// 사진을 저장 전에 작게 줄여요. (용량을 아끼고 내보내기 파일을 가볍게 하려고)
export async function shrinkImage(file, max = 1600, quality = 0.82) {
  if (!file.type.startsWith('image/')) return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
  return blob || file;
}
