// 처음 열었을 때 채워 넣는 "내 데이터" 불러오기.
//
// - 이 폴더에 js/private-seed.js 가 있으면 (내 PC 전용 파일) 그 내용으로 시작해요.
// - 없으면 (인터넷에 올리는 배포본, 다른 사람 폰) 빈 상태로 시작하고, 암호화 파일 가져오기 안내를 보여줘요.
//
// private-seed.js 는 개인 여행 정보가 들어 있어서 배포본에는 절대 넣지 않아요. (배포폴더만들기.bat 이 빼줘요)
export async function loadSeed() {
  try {
    const mod = await import(`./private-seed.js?t=${Date.now()}`); // 고친 내용이 바로 읽히게
    return mod.buildPrivateSeed();
  } catch {
    return null;
  }
}
