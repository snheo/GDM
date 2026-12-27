// 일정(plans) 규칙 모음: 정렬, 순서 바꾸기, 추가/수정/삭제.
// 하루 안의 순서는 "등록한 순서(order)"예요. 시간(time)은 보여주기만 하고 순서를 정하지 않아요.
// 순서는 드래그앤드롭(또는 위/아래 버튼)으로 바꿀 수 있어요.
import { store } from '../store.js';
import { uid } from '../utils.js';

export const dayPlans = (day) => store.all('plans').filter((p) => p.day === day).sort((a, b) => a.order - b.order);
// 여행 기간 안의 일정만 (기간을 줄여 숨긴 날은 빼요)
export const tripPlans = () => store.all('plans').filter((p) => p.day <= store.trip().days.length);
export const dayInfo = (n) => store.trip().days.find((d) => d.n === n);

// 배열 순서대로 order 를 0,1,2... 로 다시 매겨 저장해요
async function saveOrder(arr) {
  for (let i = 0; i < arr.length; i++) { arr[i].order = i; await store.save('plans', arr[i]); }
}

// afterId 를 주면 그 일정 바로 뒤에, 안 주면 맨 끝에 등록해요.
export async function addPlan(data, afterId = '') {
  const row = { id: uid(), tripId: store.trip().id, time: '', kind: 'sight', memo: '', cost: 0, q: '', done: false, order: 0, ...data };
  const arr = dayPlans(row.day);
  const i = afterId ? arr.findIndex((p) => p.id === afterId) : arr.length - 1;
  arr.splice(i + 1, 0, row);
  await saveOrder(arr);
  return row;
}

export async function updatePlan(id, patch) {
  const p = store.byId('plans', id);
  const oldDay = p.day;
  Object.assign(p, patch);
  if (p.day !== oldDay) {              // 다른 날로 옮기면 그날의 맨 끝에 붙어요
    await saveOrder(dayPlans(oldDay));
    const arr = dayPlans(p.day).filter((x) => x.id !== id); arr.push(p);
    await saveOrder(arr);
  } else {
    await store.save('plans', p);
  }
}

export async function removePlan(id) {
  const p = store.byId('plans', id);
  await store.remove('plans', id);
  if (p) await saveOrder(dayPlans(p.day));
}

// 위(-1) / 아래(+1) 로 한 칸 이동
export async function movePlan(id, dir) {
  const p = store.byId('plans', id);
  const arr = dayPlans(p.day);
  const i = arr.findIndex((x) => x.id === id), j = i + dir;
  if (j < 0 || j >= arr.length) return false;
  [arr[i], arr[j]] = [arr[j], arr[i]];
  await saveOrder(arr);
  return true;
}

// 드래그앤드롭 결과(id 순서)대로 저장
export async function reorderDay(day, ids) {
  const byId = new Map(dayPlans(day).map((p) => [p.id, p]));
  const arr = ids.map((id) => byId.get(id)).filter(Boolean);
  dayPlans(day).forEach((p) => { if (!ids.includes(p.id)) arr.push(p); }); // 혹시 빠진 게 있으면 뒤에
  await saveOrder(arr);
}

// 지도에 그릴 장소들. lat/lon(위도·경도)이 있으면 그날의 범위에 맞춰 평면 좌표(x, y)로 바꿔요.
// (실제 지도 연결 전까지 쓰는 간단한 투영이에요. 위치가 없는 일정은 지도에 나오지 않아요.)
export function mapPoints(day) {
  const list = dayPlans(day);
  const geo = list.filter((p) => p.lat != null && p.lon != null);
  if (geo.length >= 2) {
    const lat0 = geo.reduce((a, p) => a + p.lat, 0) / geo.length, kx = Math.cos(lat0 * Math.PI / 180);
    const us = geo.map((p) => p.lon * kx), vs = geo.map((p) => -p.lat);
    const minU = Math.min(...us), minV = Math.min(...vs), w = Math.max(...us) - minU, h = Math.max(...vs) - minV;
    const sc = Math.min(w > 1e-9 ? 280 / w : Infinity, h > 1e-9 ? 340 / h : Infinity);
    const s = Number.isFinite(sc) ? sc : 1;
    return geo.map((p, i) => ({ ...p, x: Math.round((40 + (us[i] - minU) * s) * 10) / 10, y: Math.round((50 + (vs[i] - minV) * s) * 10) / 10 }));
  }
  return list.filter((p) => p.x != null);
}

export async function toggleDone(id) {
  const p = store.byId('plans', id);
  p.done = !p.done;
  await store.save('plans', p);
}

// 상태: done(다녀옴) / now(지금 할 차례: 오늘의 첫 미완료) / plan(예정)
export function statusOf(p, nowId) {
  return p.done ? 'done' : p.id === nowId ? 'now' : 'plan';
}
export const nowPlanId = (day) => dayPlans(day).find((p) => !p.done)?.id ?? null;
