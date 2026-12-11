// 두 장소 사이 길찾기 (지도 앱/웹에서 열림, API 키·비용 없음)

import type { MapProvider } from "@/lib/maps/config";
import { isIOS, openAppOrWeb, openWeb } from "@/lib/openApp";

export type Spot = {
  name: string;
  lat: number;
  lng: number;
  googlePlaceId?: string; // 구글 장소 검색으로 고른 장소만 있음
};

// 저장해 둔 구글 지도 링크(…&query_place_id=ID)에서 구글 장소 ID 꺼내기
export function googlePlaceIdFrom(mapUrl: string | undefined): string | undefined {
  if (!mapUrl) return undefined;
  const m = mapUrl.match(/[?&]query_place_id=([^&#]+)/);
  return m ? decodeURIComponent(m[1]) : undefined;
}

// 이름에 쉼표나 / 가 있으면 카카오맵 주소가 깨지므로 빼고 넣음
function kakaoName(name: string, fallback: string): string {
  return encodeURIComponent(name.replace(/[,/]/g, " ").replace(/\s+/g, " ").trim() || fallback);
}

/**
 * 웹 길찾기 주소 (PC, 또는 휴대폰에 앱이 없을 때)
 * - 해외(구글): 출발·도착을 모두 넣음. 구글 장소 ID가 있으면 이름+ID로 넣어서
 *   '핀 고정 위치' 대신 장소 이름이 보임. 없으면 좌표.
 *   형식: https://developers.google.com/maps/documentation/urls/get-started (Directions)
 * - 국내(카카오): /link/by/{walk|traffic}/출발이름,위도,경도/도착이름,위도,경도
 *   형식: https://apis.map.kakao.com/web/guide/ (길찾기 바로가기)
 * - 걸을 만한 거리면 도보, 멀면 구글은 알맞은 교통수단을 고르고 카카오는 대중교통
 */
export function directionsUrl(provider: MapProvider, from: Spot, to: Spot, walkable: boolean): string {
  if (provider === "google") {
    const params = new URLSearchParams({ api: "1" });
    if (from.googlePlaceId) {
      params.set("origin", from.name);
      params.set("origin_place_id", from.googlePlaceId);
    } else {
      params.set("origin", `${from.lat},${from.lng}`);
    }
    if (to.googlePlaceId) {
      params.set("destination", to.name);
      params.set("destination_place_id", to.googlePlaceId);
    } else {
      params.set("destination", `${to.lat},${to.lng}`);
    }
    if (walkable) params.set("travelmode", "walking");
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }
  const by = walkable ? "walk" : "traffic";
  return `https://map.kakao.com/link/by/${by}/${kakaoName(from.name, "출발")},${from.lat},${from.lng}/${kakaoName(to.name, "도착")},${to.lat},${to.lng}`;
}

/**
 * 카카오맵 앱 길찾기 주소 (sp=출발 위도,경도 · ep=도착 · by=foot/publictransit)
 * 공식 문서: https://apis.map.kakao.com/android_v2/docs/api-guide/urlscheme/
 * 공식 문서에는 장소 이름 칸이 없어서 앱에서는 주소로 보여요.
 * sn/en(출발·도착 이름)은 공식 문서에 없는 시험용이에요: 카카오 담당자가 경유지 이름 칸(vn)을
 * 안내한 적이 있어서 같은 규칙으로 넣어 봄. 앱이 모르는 칸이면 그냥 무시돼요.
 */
export function kakaoAppRouteUrl(from: Spot, to: Spot, walkable: boolean): string {
  const by = walkable ? "foot" : "publictransit";
  const sn = encodeURIComponent(from.name);
  const en = encodeURIComponent(to.name);
  return `kakaomap://route?sp=${from.lat},${from.lng}&sn=${sn}&ep=${to.lat},${to.lng}&en=${en}&by=${by}`;
}

/**
 * 길찾기 열기
 * - 국내: 휴대폰이면 카카오맵 앱 먼저, 없으면 카카오맵 웹
 * - 해외: 아이폰이면 구글 지도 앱 먼저(comgooglemapsurl:// + 같은 길찾기 주소), 없으면 구글 지도 웹
 *   https://developers.google.com/maps/documentation/urls/ios-urlscheme
 *   안드로이드는 구글 지도 웹 주소를 열면 구글 지도 앱이 알아서 열려요.
 * 앱을 바로 열면 홈 화면 앱 위에 겹쳐 뜨는 브라우저가 생기지 않아서 돌아왔을 때 흰 화면이 남지 않아요.
 */
export function openDirections(provider: MapProvider, from: Spot, to: Spot, walkable: boolean) {
  const web = directionsUrl(provider, from, to, walkable);
  if (provider === "kakao") {
    openAppOrWeb(kakaoAppRouteUrl(from, to, walkable), web);
  } else if (isIOS()) {
    openAppOrWeb(web.replace(/^https:\/\//, "comgooglemapsurl://"), web);
  } else {
    openWeb(web);
  }
}
