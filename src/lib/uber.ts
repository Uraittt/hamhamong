// 우버 앱 열기 (우버 공식 유니버설 링크: https://developer.uber.com/docs/deep-linking)
// - 출발지는 앞 장소, 도착지는 다음 장소 (좌표 + 이름, 길찾기와 같은 구간)
// - 앱이 있으면 앱이 열리고, 없으면 우버 웹(앱 설치 안내)으로 가요
// - client_id(우버 앱 등록 번호)는 문서 예시에만 있고 필수라고 적혀 있지 않아서 아직 안 넣었어요
type UberSpot = { name: string; lat: number; lng: number };

export function uberUrl(from: UberSpot, to: UberSpot): string {
  const q = new URLSearchParams({
    action: "setPickup",
    "pickup[latitude]": String(from.lat),
    "pickup[longitude]": String(from.lng),
    "pickup[nickname]": from.name,
    "dropoff[latitude]": String(to.lat),
    "dropoff[longitude]": String(to.lng),
    "dropoff[nickname]": to.name,
  });
  return `https://m.uber.com/ul/?${q.toString()}`;
}
