// 준비물 [구매] 버튼: 쿠팡 검색 결과 주소 만들기 (API 키·서버 없이 검색 화면을 새 창으로 열기)

// 살 수 없는 준비물 (이 낱말이 들어 있으면 구매 버튼을 숨김)
const NOT_FOR_SALE = ["여권", "신분증", "항공권", "e티켓", "예약", "보험", "환전", "비자"];

/** 쿠팡에서 검색할 말: 괄호·가운뎃점·쉼표 등을 띄어쓰기로. 살 수 없는 준비물이면 null */
export function shoppingKeyword(text: string): string | null {
  if (NOT_FOR_SALE.some((word) => text.includes(word))) return null;
  const keyword = text
    .replace(/[()[\]{}·,/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return keyword === "" ? null : keyword;
}

/** 쿠팡 검색 결과 주소 (예: https://www.coupang.com/np/search?q=보조배터리) */
export function coupangSearchUrl(keyword: string): string {
  return `https://www.coupang.com/np/search?q=${encodeURIComponent(keyword)}`;
}

/**
 * 쿠팡 앱 검색 화면 주소 (예: coupang://search?q=보조배터리)
 * 쿠팡이 공식 문서로 공개한 형식은 아니고, 사용자들이 확인한 형식이라 나중에 바뀔 수 있어요.
 */
export function coupangAppUrl(keyword: string): string {
  return `coupang://search?q=${encodeURIComponent(keyword)}`;
}

// 휴대폰인지 (아이패드는 PC처럼 보고해서 터치 지원 여부로도 확인)
function isMobile(): boolean {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod|Android/i.test(ua)) return true;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints > 1;
}

/**
 * 쿠팡에서 검색하기.
 * 휴대폰: 먼저 쿠팡 앱을 열어 보고, 1.5초 안에 앱으로 넘어가지 않으면(앱이 없으면) 웹 검색 화면을 열어요.
 * PC: 바로 웹 검색 화면을 새 창으로 열어요.
 */
export function openCoupangSearch(keyword: string) {
  const webUrl = coupangSearchUrl(keyword);
  const openWeb = () => {
    const w = window.open(webUrl, "_blank");
    if (w) w.opener = null;
    else window.location.href = webUrl; // 새 창이 막히면 지금 창에서 열기
  };
  if (!isMobile()) {
    openWeb();
    return;
  }
  // 쿠팡 앱으로 넘어가서 이 화면이 가려지면, 웹은 열지 않아요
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
    openWeb();
  }, 1500);
  document.addEventListener("visibilitychange", cancel);
  window.addEventListener("pagehide", stop);
  window.location.href = coupangAppUrl(keyword);
}
