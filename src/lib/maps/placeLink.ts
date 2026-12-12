// 장소의 지도 링크 열기 ([지도 보기 ↗], [카카오맵에서 영업시간 확인 ↗])
//
// 홈 화면 앱에서 웹 주소를 새 창으로 열면 앱 위에 브라우저가 겹쳐 뜨고,
// 닫거나 지도 앱으로 넘어갔다 돌아오면 흰 화면이 남아요.
// 그래서 길찾기처럼 지도 앱을 먼저 바로 열고, 앱이 없으면 웹으로 열어요.

import { isIOS, openAppOrWeb, openWeb } from "@/lib/openApp";

/** 카카오맵 장소 링크(https://place.map.kakao.com/26338954)에서 장소 번호. 아니면 null */
export function kakaoPlaceId(url: string): string | null {
  const m = url.match(/^https?:\/\/(?:m\.)?place\.map\.kakao\.com\/(?:m\/)?(\d+)/);
  return m ? m[1] : null;
}

/** 구글 지도 웹 주소인지 (https://www.google.com/maps/...) */
export function isGoogleMapsUrl(url: string): boolean {
  return /^https:\/\/(?:www\.|maps\.)?google\.[a-z.]+\/maps\b/.test(url);
}

/**
 * 휴대폰에서 먼저 열어 볼 지도 앱 주소 (없으면 null = 웹만)
 * - 카카오맵 장소: kakaomap://place?id=번호 (카카오맵 앱 공식 주소, 장소 상세 화면)
 *   https://apis.map.kakao.com/android_v2/docs/api-guide/urlscheme/
 * - 구글 지도(아이폰): comgooglemapsurl:// + 같은 주소 (구글 공식 iOS 문서, 길찾기와 같은 방식)
 *   https://developers.google.com/maps/documentation/urls/ios-urlscheme
 *   안드로이드는 구글 지도 웹 주소를 열면 구글 지도 앱이 알아서 열려요.
 * - 그 밖(직접 붙여 넣은 네이버 지도·짧은 공유 링크 등): 어느 앱인지 몰라서 웹으로
 */
export function placeAppUrl(url: string, ios: boolean): string | null {
  const kakaoId = kakaoPlaceId(url);
  if (kakaoId) return `kakaomap://place?id=${kakaoId}`;
  if (ios && isGoogleMapsUrl(url)) return url.replace(/^https:\/\//, "comgooglemapsurl://");
  return null;
}

/** 장소 지도 링크 열기: 휴대폰은 지도 앱 먼저(1.5초 안에 안 넘어가면 웹), PC는 새 탭 */
export function openPlaceLink(url: string) {
  const app = placeAppUrl(url, isIOS());
  if (app) openAppOrWeb(app, url);
  else openWeb(url);
}
