// 비밀번호로 파일을 암호화/복호화하는 파일. 브라우저에 내장된 Web Crypto 를 써요. (외부 라이브러리 없음)
//  - 비밀번호 → 키 만들기: PBKDF2-SHA256, 250,000번 반복
//  - 암호화: AES-256-GCM (내용이 바뀌거나 비밀번호가 틀리면 열리지 않아요)
// 주의: Web Crypto 는 https 또는 localhost 에서만 동작해요. (file:// 로 열면 안 돼요)

const enc = new TextEncoder();
const dec = new TextDecoder();
const ITER = 250000;

export function toB64(buf) {
  const bytes = new Uint8Array(buf); let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function deriveKey(password, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
  );
}

// 객체 → 암호화된 봉투(JSON 으로 저장 가능)
export async function encryptJSON(obj, password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(password, salt, ITER);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return { app: 'gildongmu', format: 1, kdf: 'PBKDF2-SHA256', iter: ITER, salt: toB64(salt), iv: toB64(iv), ct: toB64(ct) };
}

// 봉투 → 객체. 비밀번호가 틀리거나 파일이 망가지면 오류를 던져요.
export async function decryptJSON(envelope, password) {
  if (!envelope || envelope.app !== 'gildongmu' || !envelope.ct) throw new Error('길동무 파일이 아니에요.');
  try {
    const key = await deriveKey(password, fromB64(envelope.salt), envelope.iter || ITER);
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(envelope.iv) }, key, fromB64(envelope.ct));
    return JSON.parse(dec.decode(pt));
  } catch {
    throw new Error('비밀번호가 맞지 않거나 파일이 손상됐어요.');
  }
}
