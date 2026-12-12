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

const NO_REACTION_MS = 2500; // 아무 반응이 없으면 이만큼 기다렸다가 웹으로
const AFTER_DIALOG_MS = 600; // 확인 창이 닫히고 이 화면으로 돌아온 뒤, 앱으로 넘어가는지 기다리는 시간
const GIVE_UP_MS = 15000; // 이 뒤로는 아무것도 안 해요 (나중에 돌아왔을 때 웹이 뜨지 않게)

/**
 * 휴대폰: 앱 주소(appUrl)를 먼저 열어 보고, 앱으로 넘어가지 않으면(앱이 없으면) 웹 주소를 열어요.
 * PC: 바로 웹 주소를 새 창으로 열어요.
 * 앱 주소를 바로 열면, 홈 화면 앱 위에 겹쳐 뜨는 브라우저가 생기지 않아서
 * 앱에서 돌아왔을 때 흰 화면이 남지 않아요.
 *
 * 아이폰 홈 화면 앱은 "○○에서 열겠습니까?" 확인 창을 띄울 때가 있어서 (2026-12-12 HM 님: 웹뷰가 먼저 뜨고 앱으로 넘어감)
 * - 앱으로 넘어가 화면이 가려지면(hidden) → 웹은 열지 않고 끝
 * - 확인 창 등으로 이 화면이 잠깐 비활성(blur) → 시간 재기를 멈추고 기다림
 *     · 그 뒤 앱으로 넘어가면 → 끝
 *     · 확인 창에서 [취소]했거나 "앱이 없어요" 안내 뒤 돌아오면(focus) → 그때 웹
 * - 아무 반응이 없으면 2.5초 뒤 웹
 */
export function openAppOrWeb(appUrl: string, webUrl: string) {
  if (!isMobile()) {
    openWeb(webUrl);
    return;
  }
  let noReaction = 0;
  let afterDialog = 0;
  let giveUp = 0;
  const stop = () => {
    window.clearTimeout(noReaction);
    window.clearTimeout(afterDialog);
    window.clearTimeout(giveUp);
    document.removeEventListener("visibilitychange", onVisibility);
    window.removeEventListener("pagehide", stop);
    window.removeEventListener("blur", onBlur);
    window.removeEventListener("focus", onFocus);
  };
  const fallback = () => {
    stop();
    openWeb(webUrl);
  };
  // 앱으로 넘어가서 이 화면이 가려지면, 웹은 열지 않아요
  const onVisibility = () => {
    if (document.visibilityState === "hidden") stop();
  };
  // 확인 창이 떴어요 → 사람이 고를 때까지 기다려요
  const onBlur = () => {
    window.clearTimeout(noReaction);
    window.clearTimeout(afterDialog);
  };
  // 확인 창이 닫혔어요 → 곧 앱으로 넘어가지 않으면(취소·앱 없음) 웹
  const onFocus = () => {
    window.clearTimeout(afterDialog);
    afterDialog = window.setTimeout(() => {
      if (document.visibilityState === "visible") fallback();
    }, AFTER_DIALOG_MS);
  };
  noReaction = window.setTimeout(fallback, NO_REACTION_MS);
  giveUp = window.setTimeout(stop, GIVE_UP_MS);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pagehide", stop);
  window.addEventListener("blur", onBlur);
  window.addEventListener("focus", onFocus);
  window.location.href = appUrl;
}
