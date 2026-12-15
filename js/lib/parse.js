// 사용자가 적은 글을 일정으로 바꿔주는 도구 (한 줄 입력, 메모 붙여넣기)

// 글을 보고 장소 종류를 짐작해요.
export function guessKind(text) {
  if (/비행|항공|공항|KE\d+/.test(text)) return 'flight';
  if (/기차|열차|전철|지하철|버스|JR|라피트|이동/.test(text)) return 'train';
  if (/식당|맛집|점심|저녁|아침|라멘|우동|초밥|카페|먹/.test(text)) return 'food';
  if (/호텔|숙소|체크인|체크아웃/.test(text)) return 'stay';
  if (/쇼핑|면세|기념품|마트/.test(text)) return 'shop';
  if (/산책|거리|걷/.test(text)) return 'walk';
  return 'sight';
}

// 한 줄 → { name, kind, time }  (시간을 적었으면 time 에 담고, 없으면 빈 문자열)
export function parseLine(line) {
  const m = line.match(/(\d{1,2}):(\d{2})/);
  const name = line.replace(/(\d{1,2}):(\d{2})/, '').replace(/^\s*[-•*·]\s*/, '').trim();
  return { name: name || line.trim(), kind: guessKind(line), time: m ? `${m[1].padStart(2, '0')}:${m[2]}` : '' };
}

// 여러 줄 → [{ day, name, kind, time }]  (적은 순서 = 등록 순서)
// "Day 2" / "2일차" 가 나오면 그 줄부터 날짜가 바뀌어요.
export function parseText(text, defaultDay = 1) {
  const out = []; let day = defaultDay;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const d = line.match(/^(?:day\s*(\d+)|(\d+)\s*일\s*차)/i);
    if (d) { day = Number(d[1] || d[2]); continue; }
    out.push({ day, ...parseLine(line) });
  }
  return out;
}
