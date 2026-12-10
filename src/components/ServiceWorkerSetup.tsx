"use client";

import { useEffect } from "react";

// 서비스 워커(public/sw.js)를 등록한다. 화면에는 아무것도 그리지 않음.
// 배포할 때마다 주소의 v 값이 바뀌어서, 폰에 저장된 앱 파일도 새 버전으로 바뀐다.
// 개발 중(npm run dev)에는 저장본 때문에 헷갈리지 않도록 등록하지 않는다.
const BUILD_ID = process.env.NEXT_PUBLIC_BUILD_ID ?? "dev";

export default function ServiceWorkerSetup() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    navigator.serviceWorker
      .register(`/sw.js?v=${encodeURIComponent(BUILD_ID)}`, {
        scope: "/",
        updateViaCache: "none",
      })
      .catch(() => {
        // 등록이 안 돼도 앱은 평소처럼 동작함 (끊겼을 때 열리는 기능만 없음)
      });
  }, []);
  return null;
}
