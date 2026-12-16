"use client";

// 홈 화면에 추가(앱 설치) 도우미 (손님 화면에서 씀, 2026-12-16)
// - 안드로이드 Chrome: 브라우저가 "설치할 수 있어요" 신호(beforeinstallprompt)를 주면 [앱 설치] 버튼으로 바로 설치
// - 아이폰: 웹에서 설치 창을 띄울 방법이 없어서 공유 버튼 → '홈 화면에 추가' 순서를 글로 안내

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let deferred: InstallPromptEvent | null = null;

if (typeof window !== "undefined") {
  // 이 신호는 페이지를 열자마자 한 번 오기 때문에, 화면이 뜨기 전부터 받아 둬요
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // 브라우저가 알아서 띄우는 작은 안내 대신 우리 버튼으로
    deferred = e as InstallPromptEvent;
  });
  window.addEventListener("appinstalled", () => {
    deferred = null;
  });
}

/** 지금 홈 화면 앱(주소창 없는 앱 화면)으로 열려 있는지 */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

/** 아이폰·아이패드인지 (아이패드는 PC처럼 보이기도 해서 터치로도 확인) */
export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
}

/** [앱 설치] 버튼을 보여줄 수 있는지 (안드로이드 Chrome 등) */
export function canPromptInstall(): boolean {
  return deferred !== null;
}

/** 설치 창 띄우기. 설치했으면 true */
export async function promptInstall(): Promise<boolean> {
  if (!deferred) return false;
  const e = deferred;
  deferred = null; // 한 번만 쓸 수 있어요
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === "accepted";
}
