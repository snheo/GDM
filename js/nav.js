// 화면 이동 / 다시 그리기를 위한 작은 연결 파일.
// 화면 파일들이 서로(또는 router.js 와) 직접 import 하지 않아도 되도록 중간에 둔 거예요.
export const nav = {
  go: (id) => { location.hash = '#/' + id; },   // router.js 가 시작할 때 진짜 동작으로 바꿔줘요
  rerender: () => {},                          // 현재 화면을 다시 그려요
};
