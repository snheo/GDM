// 브라우저가 녹화한 mp4 는 몇 초짜리 조각(moof + mdat)이 이어진 모양이라, 갤러리 앱이 첫 조각만 보고
// 길이를 "3초"처럼 잘못 보여줘요. 조각을 풀어 길이와 위치표가 앞에 있는 보통 mp4 로 다시 묶어요.
// 영상·소리 데이터는 다시 압축하지 않고 원본 파일 조각을 그대로 이어 붙여요.

const str = (u, p) => String.fromCharCode(u[p], u[p + 1], u[p + 2], u[p + 3]);
const view = (u) => new DataView(u.buffer, u.byteOffset, u.byteLength);

// 상자 안의 상자들: { type, all: 머리까지, body: 내용 }
function boxes(u) {
  const list = [], v = view(u);
  for (let p = 0; p + 8 <= u.length;) {
    let size = v.getUint32(p), head = 8;
    if (size === 1) { size = Number(v.getBigUint64(p + 8)); head = 16; }
    if (size === 0) size = u.length - p;
    if (size < head || p + size > u.length) break;
    list.push({ type: str(u, p + 4), all: u.subarray(p, p + size), body: u.subarray(p + head, p + size) });
    p += size;
  }
  return list;
}
const child = (u, type) => boxes(u).find((b) => b.type === type);

function make(type, ...parts) {
  const size = 8 + parts.reduce((n, x) => n + x.length, 0), out = new Uint8Array(size);
  view(out).setUint32(0, size);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  let p = 8;
  for (const x of parts) { out.set(x, p); p += x.length; }
  return out;
}
function words(list) {
  const out = new Uint8Array(list.length * 4), v = view(out);
  list.forEach((n, i) => v.setUint32(i * 4, n >>> 0));
  return out;
}

// 파일 맨 위의 상자 위치만 읽어요 (영상 데이터는 메모리에 올리지 않아요)
async function topBoxes(blob) {
  const list = [];
  for (let p = 0; p + 8 <= blob.size;) {
    const head = new Uint8Array(await blob.slice(p, p + 16).arrayBuffer()), v = view(head);
    let size = v.getUint32(0), skip = 8;
    if (size === 1) { size = Number(v.getBigUint64(8)); skip = 16; }
    if (size === 0) size = blob.size - p;
    if (size < skip || p + size > blob.size) break; // 끝이 잘린 조각은 버려요
    list.push({ type: str(head, 4), start: p, size, skip });
    p += size;
  }
  return list;
}
const load = async (blob, b) => new Uint8Array(await blob.slice(b.start, b.start + b.size).arrayBuffer()).subarray(b.skip);

// 조각 하나(moof)를 읽어 트랙별 샘플과 데이터 위치를 모아요
function readFragment(moof, moofStart, tracks, chunks) {
  let prevEnd = null;
  for (const traf of boxes(moof).filter((b) => b.type === 'traf')) {
    const tfhd = child(traf.body, 'tfhd').body, hv = view(tfhd);
    const flags = hv.getUint32(0) & 0xffffff, track = tracks.get(hv.getUint32(4));
    if (!track) continue;
    let p = 8, base = null;
    if (flags & 0x1) { base = Number(hv.getBigUint64(p)); p += 8; }
    if (flags & 0x2) p += 4;
    let dur = track.def.dur, size = track.def.size, sflags = track.def.flags;
    if (flags & 0x8) { dur = hv.getUint32(p); p += 4; }
    if (flags & 0x10) { size = hv.getUint32(p); p += 4; }
    if (flags & 0x20) { sflags = hv.getUint32(p); p += 4; }
    if (base === null) base = flags & 0x20000 || prevEnd === null ? moofStart : prevEnd;

    // 녹화를 잠깐 멈췄던 곳처럼 시각이 비면, 앞 샘플을 그만큼 늘려서 영상과 소리가 어긋나지 않게 해요
    const tfdt = child(traf.body, 'tfdt')?.body;
    if (tfdt) {
      const at = tfdt[0] === 1 ? Number(view(tfdt).getBigUint64(4)) : view(tfdt).getUint32(4);
      if (!track.dur.length) { track.start = at; track.time = at; }
      else if (at > track.time) { track.dur[track.dur.length - 1] += at - track.time; track.time = at; }
    }

    let offset = base;
    for (const trun of boxes(traf.body).filter((b) => b.type === 'trun')) {
      const r = view(trun.body), f = r.getUint32(0) & 0xffffff, count = r.getUint32(4);
      let q = 8, first = null;
      if (f & 0x1) { offset = base + r.getInt32(q); q += 4; }
      if (f & 0x4) { first = r.getUint32(q); q += 4; }
      let length = 0;
      for (let i = 0; i < count; i++) {
        let d = dur, s = size, fl = i === 0 && first !== null ? first : sflags, cts = 0;
        if (f & 0x100) { d = r.getUint32(q); q += 4; }
        if (f & 0x200) { s = r.getUint32(q); q += 4; }
        if (f & 0x400) { fl = r.getUint32(q); q += 4; }
        if (f & 0x800) { cts = r.getInt32(q); q += 4; }
        track.dur.push(d); track.size.push(s); track.cts.push(cts); track.sync.push(!(fl & 0x10000));
        track.time += d; length += s;
      }
      if (count) chunks.push({ track, from: offset, length, count });
      offset += length;
    }
    prevEnd = offset;
  }
}

// 같은 값이 이어지면 [개수, 값] 으로 묶어요
function runs(list) {
  const out = [];
  for (const x of list) { if (out.length && out[out.length - 1][1] === x) out[out.length - 1][0]++; else out.push([1, x]); }
  return out;
}

// mvhd·tkhd·mdhd 의 길이 칸만 고쳐 써요
function withDuration(box, value, at0, at1) {
  const out = box.slice(), body = out.subarray(8), v = view(body);
  if (body[0] === 1) v.setBigUint64(at1, BigInt(value)); else v.setUint32(at0, value >>> 0);
  return out;
}

function stbl(track, stsd, chunks, offsets) {
  const mine = chunks.map((c, i) => [c, offsets[i]]).filter(([c]) => c.track === track);
  const stts = runs(track.dur);
  const parts = [stsd, make('stts', words([0, stts.length, ...stts.flat()]))];
  if (track.cts.some((x) => x)) {
    const ctts = runs(track.cts);
    parts.push(make('ctts', words([0x01000000, ctts.length, ...ctts.flat()])));
  }
  if (track.sync.some((x) => !x)) {
    const keys = track.sync.flatMap((x, i) => (x ? [i + 1] : []));
    parts.push(make('stss', words([0, keys.length, ...keys])));
  }
  const stsc = [];
  mine.forEach(([c], i) => { if (!stsc.length || stsc[stsc.length - 1][1] !== c.count) stsc.push([i + 1, c.count, 1]); });
  parts.push(make('stsc', words([0, stsc.length, ...stsc.flat()])));
  parts.push(make('stsz', words([0, 0, track.size.length, ...track.size])));
  parts.push(make('stco', words([0, mine.length, ...mine.map(([, o]) => o)])));
  return make('stbl', ...parts);
}

function buildMoov(moov, tracks, chunks, offsets) {
  const mvhd = child(moov, 'mvhd'), m = view(mvhd.body);
  const scale = m.getUint32(mvhd.body[0] === 1 ? 20 : 12);
  const inMovie = (t, n) => Math.round((n / t.scale) * scale);
  const longest = Math.max(...[...tracks.values()].map((t) => inMovie(t, t.time)));
  const out = [withDuration(mvhd.all, longest, 16, 24)];
  for (const b of boxes(moov)) {
    if (b.type === 'mvhd' || b.type === 'mvex') continue;
    if (b.type !== 'trak') { out.push(b.all); continue; }
    const tkhd = child(b.body, 'tkhd'), id = view(tkhd.body).getUint32(tkhd.body[0] === 1 ? 20 : 12), track = tracks.get(id);
    const media = track.time - track.start, total = inMovie(track, track.time), wait = inMovie(track, track.start);
    const trak = [withDuration(tkhd.all, total, 20, 28)];
    // 늦게 시작한 트랙은 그만큼 비워 두고 시작해요
    if (wait > 0) trak.push(make('edts', make('elst', words([0, 2, wait, 0xffffffff, 0x10000, inMovie(track, media), 0, 0x10000]))));
    const mdia = child(b.body, 'mdia');
    trak.push(make('mdia', ...boxes(mdia.body).map((x) => {
      if (x.type === 'mdhd') return withDuration(x.all, media, 16, 24);
      if (x.type !== 'minf') return x.all;
      return make('minf', ...boxes(x.body).map((y) => (y.type === 'stbl' ? stbl(track, child(y.body, 'stsd').all, chunks, offsets) : y.all)));
    })));
    out.push(make('trak', ...trak));
  }
  return make('moov', ...out);
}

async function remux(blob) {
  const top = await topBoxes(blob);
  const moovAt = top.find((b) => b.type === 'moov');
  if (!moovAt || !top.some((b) => b.type === 'moof')) return blob; // 이미 보통 mp4
  const moov = await load(blob, moovAt);

  const tracks = new Map();
  const trex = new Map(boxes(child(moov, 'mvex')?.body || new Uint8Array()).filter((b) => b.type === 'trex')
    .map((b) => { const v = view(b.body); return [v.getUint32(4), { dur: v.getUint32(12), size: v.getUint32(16), flags: v.getUint32(20) }]; }));
  for (const trak of boxes(moov).filter((b) => b.type === 'trak')) {
    const tkhd = child(trak.body, 'tkhd').body, id = view(tkhd).getUint32(tkhd[0] === 1 ? 20 : 12);
    const mdhd = child(child(trak.body, 'mdia').body, 'mdhd').body;
    tracks.set(id, { scale: view(mdhd).getUint32(mdhd[0] === 1 ? 20 : 12), def: trex.get(id) || { dur: 0, size: 0, flags: 0 }, dur: [], size: [], cts: [], sync: [], start: 0, time: 0 });
  }

  const chunks = [];
  for (const b of top.filter((x) => x.type === 'moof')) readFragment(await load(blob, b), b.start, tracks, chunks);
  if (!chunks.length || chunks.some((c) => c.from + c.length > blob.size)) return blob;

  const ftyp = make('ftyp', new TextEncoder().encode('isom'), words([0x200]), new TextEncoder().encode('isomiso2avc1mp41'));
  const total = chunks.reduce((n, c) => n + c.length, 0);
  const head = buildMoov(moov, tracks, chunks, chunks.map(() => 0));
  let at = ftyp.length + head.length + 8; // moov 크기는 위치 값에 따라 달라지지 않아요
  const offsets = chunks.map((c) => { const o = at; at += c.length; return o; });
  if (at >= 2 ** 32) return blob;
  const mdat = new Uint8Array(8);
  view(mdat).setUint32(0, total + 8);
  mdat.set(new TextEncoder().encode('mdat'), 4);
  return new Blob([ftyp, buildMoov(moov, tracks, chunks, offsets), mdat, ...chunks.map((c) => blob.slice(c.from, c.from + c.length))], { type: blob.type });
}

// 다시 묶지 못하면 녹화한 그대로 돌려줘요
export async function fixMp4(blob) {
  if (!blob.type.startsWith('video/mp4')) return blob;
  try { return await remux(blob); } catch (err) { console.error(err); return blob; }
}
