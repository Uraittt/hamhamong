import { openAppOrWeb } from "@/lib/openApp";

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

/** 쿠팡에서 검색하기: 휴대폰은 쿠팡 앱 먼저, 안 되면 웹 (openApp.ts) */
export function openCoupangSearch(keyword: string) {
  openAppOrWeb(coupangAppUrl(keyword), coupangSearchUrl(keyword));
}
