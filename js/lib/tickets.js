// 교통편에 붙인 티켓 파일(fileIds)은 다른 기기의 데이터로 바꿔 가져와도 잃지 않게 해요.
// 새 데이터에 파일 정보가 아예 없을 때만, 같은 이름·날짜의 예전 항목에서 옮겨 와요.
const same = (a, b) => a.title === b.title && a.date === b.date;

export function keepTickets(oldRows, newRows) {
  const rows = newRows.map((r) => {
    if (r.fileIds !== undefined) return r;
    const old = oldRows.find((o) => o.id === r.id || same(o, r));
    return old?.fileIds?.length ? { ...r, fileIds: old.fileIds } : r;
  });
  const lost = oldRows.filter((o) => o.fileIds?.length && !rows.some((r) => r.id === o.id || same(o, r)));
  return [...rows, ...lost];
}
