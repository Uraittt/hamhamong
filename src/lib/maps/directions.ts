// 두 장소 사이 길찾기 링크 (지도 앱/웹에서 열림, API 키·비용 없음)

import type { MapProvider } from "@/lib/maps/config";

type Spot = { name: string; lat: number; lng: number };

/**
 * - 해외(구글): 출발·도착을 모두 넣은 길찾기
 * - 걸을 만한 거리면 도보, 멀면 이동 수단은 구글이 고름
 *   형식: https://developers.google.com/maps/documentation/urls/get-started (Directions)
 * - 국내(카카오): 공식으로 확인된 형식은 도착지만 넣는 /link/to/이름,위도,경도 라서
 *   다음 장소까지의 길찾기를 열고, 출발지는 카카오맵에서 고름(보통 내 위치)
 */
export function directionsUrl(provider: MapProvider, from: Spot, to: Spot, walkable: boolean): string {
  if (provider === "google") {
    const params = new URLSearchParams({
      api: "1",
      origin: `${from.lat},${from.lng}`,
      destination: `${to.lat},${to.lng}`,
    });
    // 걸을 만한 거리면 도보로, 멀면 구글이 알맞은 교통수단(대중교통 등)을 골라 보여줌
    if (walkable) params.set("travelmode", "walking");
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }
  // 이름에 쉼표나 / 가 있으면 주소가 깨지므로 빼고 넣음
  const name = encodeURIComponent(to.name.replace(/[,/]/g, " ").trim() || "도착");
  return `https://map.kakao.com/link/to/${name},${to.lat},${to.lng}`;
}
