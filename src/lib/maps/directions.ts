// 두 장소 사이 길찾기 (지도 앱/웹에서 열림, API 키·비용 없음)

import type { MapProvider } from "@/lib/maps/config";
import { openAppOrWeb } from "@/lib/openApp";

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
 * 카카오맵 앱 길찾기 주소 (sp=출발 위도,경도 · ep=도착 · by=FOOT/PUBLICTRANSIT)
 * 카카오 개발자 포럼에서 카카오 담당자가 답변에 쓴 형식이에요. 앱에서는 이름 대신 주소로 보일 수 있어요.
 * https://devtalk.kakao.com/t/ios-url-scheme-kakaomap-route/152555
 */
export function kakaoAppRouteUrl(from: Spot, to: Spot, walkable: boolean): string {
  return `kakaomap://route?sp=${from.lat},${from.lng}&ep=${to.lat},${to.lng}&by=${walkable ? "FOOT" : "PUBLICTRANSIT"}`;
}

/** 길찾기 열기: 국내는 휴대폰이면 카카오맵 앱 먼저, 해외는 구글 지도 링크 */
export function openDirections(provider: MapProvider, from: Spot, to: Spot, walkable: boolean) {
  const web = directionsUrl(provider, from, to, walkable);
  if (provider === "kakao") {
    openAppOrWeb(kakaoAppRouteUrl(from, to, walkable), web);
    return;
  }
  const w = window.open(web, "_blank");
  if (w) w.opener = null;
  else window.location.href = web;
}
