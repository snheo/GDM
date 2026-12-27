// 당일 환율 ("1 외화 = 몇 원").
// 무료 서비스 Frankfurter(유럽중앙은행 고시 환율, 키 필요 없음)에서 받아 와요. 보내는 것은 통화 이름뿐이에요.
// 주말·공휴일에는 마지막 영업일 환율이 와요. 실제 카드 청구 환율과는 조금 달라요.
import { store } from '../store.js';
import { getNow } from '../config.js';

const FOREIGN = ['CAD', 'USD'];
const API = (cur) => `https://api.frankfurter.dev/v1/latest?base=${cur}&symbols=KRW`;
const RETRY_MS = 60000; // 실패하면 잠시 뒤에 다시 시도해요

export const rateOf = (cur) => cur === 'KRW' ? 1 : Number(store.setting('rate:' + cur, 0)) || 0;

let running = null;
let failedAt = 0;

async function getJson(url) {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 7000);
  try {
    const res = await fetch(url, { signal: stop.signal, cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return await res.json();
  } finally { clearTimeout(timer); }
}

// 하루에 한 번 받아 둬요. 새 값을 저장했으면 true, 그럴 필요가 없었으면 false, 실패하면 null
export function refreshRates({ force = false } = {}) {
  const today = getNow().date;
  if (!force && (store.setting('rateChecked') === today || Date.now() - failedAt < RETRY_MS)) return Promise.resolve(false);
  running ??= (async () => {
    try {
      const data = await Promise.all(FOREIGN.map((c) => getJson(API(c))));
      if (!data.every((d) => d?.rates?.KRW > 0)) throw new Error('환율 값이 없어요');
      for (const [i, cur] of FOREIGN.entries()) await store.setSetting('rate:' + cur, Math.round(data[i].rates.KRW * 100) / 100);
      await store.setSetting('rateDate', data[0].date);
      await store.setSetting('rateChecked', today);
      return true;
    } catch (err) {
      console.warn('환율을 받지 못했어요', err);
      failedAt = Date.now();
      return null;
    } finally { running = null; }
  })();
  return running;
}

// 인터넷이 없을 때 직접 적어 두는 값 (오늘은 자동으로 덮어쓰지 않아요)
export async function setRates(values) {
  for (const cur of FOREIGN) await store.setSetting('rate:' + cur, values[cur] > 0 ? values[cur] : 0);
  await store.setSetting('rateDate', '');
  await store.setSetting('rateChecked', getNow().date);
}
