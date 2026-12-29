// 여행 기록 카드. 카드 = 자료 'journal' 한 줄(제목·내용·체크), 사진·동영상 = 자료 'photos' (cardId 로 카드에 붙어요).
import { store } from '../store.js';
import { db } from '../db.js';

const checks = { useTitle: true, usePhoto: true, useContent: true }; // 동영상에 넣을지
const byOrder = (a, b) => (a.created || a.updatedAt || 0) - (b.created || b.updatedAt || 0);

// 예전 방식(날짜별 일기 + 따로 모은 사진)으로 남은 것을 카드로 옮겨요. 내용은 지우지 않고, 고친 시각도 그대로 둬요.
export async function ensureCards() {
  let changed = false;
  for (const j of store.all('journal').filter((r) => !r.card)) {
    const { text, ...rest } = j;
    await db.put('journal', { ...rest, card: 1, title: j.title || '', content: j.content ?? text ?? '', ...checks, created: j.updatedAt || Date.now() });
    changed = true;
  }
  if (changed) await store.reload();
  const cards = new Set(store.all('journal').map((c) => c.id));
  const loose = store.all('photos').filter((p) => !cards.has(p.cardId));
  if (!loose.length) return;
  for (const p of loose) {
    let card = store.all('journal').filter((c) => c.date === p.date).sort(byOrder)[0];
    if (!card) {
      card = { id: `jc-${p.date}`, tripId: p.tripId, date: p.date, card: 1, title: '', content: '', ...checks, created: p.updatedAt || Date.now(), updatedAt: p.updatedAt || Date.now() };
      await db.put('journal', card);
      await store.reload();
    }
    await db.put('photos', { ...p, cardId: card.id, created: p.created || p.updatedAt || Date.now() });
  }
  await store.reload();
}

export const mediaOf = (cardId) => store.all('photos').filter((p) => p.cardId === cardId).sort(byOrder);

// 날짜 순서, 같은 날은 만든 순서. 비어 있는 카드는 빼요.
export function cardsByDate(date) {
  return store.all('journal')
    .filter((c) => (!date || c.date === date) && (c.title || c.content || mediaOf(c.id).length))
    .sort((a, b) => a.date.localeCompare(b.date) || byOrder(a, b));
}
