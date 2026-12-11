// 휴대폰에서 다른 앱(쿠팡·카카오맵 등)을 먼저 열고, 앱이 없으면 웹으로 여는 도우미

// 휴대폰인지 (아이패드는 PC처럼 보고해서 터치 지원 여부로도 확인)
export function isMobile(): boolean {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

// 아이폰·아이패드인지
export function isIOS(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

export function openWeb(webUrl: string) {
  const w = window.open(webUrl, "_blank");
  if (w) w.opener = null;
  else window.location.href = webUrl; // 새 창이 막히면 지금 창에서 열기
}

/**
 * 휴대폰: 앱 주소(appUrl)를 먼저 열어 보고, 1.5초 안에 앱으로 넘어가지 않으면(앱이 없으면) 웹 주소를 열어요.
 * PC: 바로 웹 주소를 새 창으로 열어요.
 * 앱 주소를 바로 열면, 홈 화면 앱 위에 겹쳐 뜨는 브라우저가 생기지 않아서
 * 앱에서 돌아왔을 때 흰 화면이 남지 않아요.
 */
export function openAppOrWeb(appUrl: string, webUrl: string) {
  if (!isMobile()) {
    openWeb(webUrl);
    return;
  }
  // 앱으로 넘어가서 이 화면이 가려지면, 웹은 열지 않아요
  const cancel = () => {
    if (document.visibilityState === "hidden") stop();
  };
  const stop = () => {
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", cancel);
    window.removeEventListener("pagehide", stop);
  };
  const timer = window.setTimeout(() => {
    stop();
    openWeb(webUrl);
  }, 1500);
  document.addEventListener("visibilitychange", cancel);
  window.addEventListener("pagehide", stop);
  window.location.href = appUrl;
}
