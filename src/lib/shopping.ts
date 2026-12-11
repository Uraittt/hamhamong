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
