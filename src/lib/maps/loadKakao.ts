// 카카오 지도 스크립트를 한 번만 불러오는 도구 (장소 검색용 services 기능 포함)

import { KAKAO_MAP_KEY } from "@/lib/maps/config";

let loading: Promise<void> | null = null;

export function loadKakaoMaps(): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    // autoload=false: 스크립트가 다 받아진 뒤 kakao.maps.load()로 직접 시작
    script.src = `https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(KAKAO_MAP_KEY)}&autoload=false&libraries=services`;
    script.async = true;
    script.onload = () => {
      // 키나 도메인이 틀리면 스크립트는 받아져도 kakao 객체가 없을 수 있음
      if (!window.kakao?.maps) {
        loading = null;
        reject(new Error("카카오 지도 키 또는 도메인 설정을 확인해 주세요"));
        return;
      }
      kakao.maps.load(() => resolve());
    };
    script.onerror = () => {
      loading = null;
      reject(new Error("카카오 지도 스크립트를 불러오지 못했어요"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

declare global {
  interface Window {
    kakao?: typeof kakao;
  }
}
