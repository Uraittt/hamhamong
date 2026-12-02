// 구글 지도 스크립트를 한 번만 불러오는 도구 (공식 "동적 로딩" 방식, 라이브러리 설치 없음)

import { GOOGLE_MAPS_KEY } from "@/lib/maps/config";

let loading: Promise<void> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();

declare global {
  interface Window {
    __hamhamongGoogleReady?: () => void;
    gm_authFailure?: () => void; // 키가 틀렸거나 도메인 제한에 걸리면 구글이 불러주는 함수
  }
}

export function loadGoogleMaps(): Promise<void> {
  if (loading) return loading;
  loading = new Promise<void>((resolve, reject) => {
    window.__hamhamongGoogleReady = () => resolve();
    window.gm_authFailure = () => {
      authFailed = true;
      authListeners.forEach((listener) => listener());
    };
    const params = new URLSearchParams({
      key: GOOGLE_MAPS_KEY,
      v: "weekly",
      loading: "async",
      language: "ko", // 지도 글자와 검색 결과를 한국어로
      callback: "__hamhamongGoogleReady",
    });
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      loading = null; // 다음에 다시 시도할 수 있게
      reject(new Error("구글 지도 스크립트를 불러오지 못했어요"));
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** 키 인증 실패를 알려줌. 이미 실패했으면 바로 호출. 돌려주는 함수로 구독 해제 */
export function onGoogleAuthFailure(listener: () => void): () => void {
  if (authFailed) listener();
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}
