// 통화 목록과 나라별 기본 통화

export type Currency = {
  code: string; // 국제 통화 코드 (KRW, JPY …)
  name: string; // 한글 이름
  decimals: number; // 소수점 자리 (원·엔은 0)
  unit: number; // 환율을 보여줄 단위 (100엔 = 903원처럼)
};

export const CURRENCIES: Currency[] = [
  { code: "KRW", name: "원", decimals: 0, unit: 1 },
  { code: "JPY", name: "엔", decimals: 0, unit: 100 },
  { code: "USD", name: "달러", decimals: 2, unit: 1 },
  { code: "EUR", name: "유로", decimals: 2, unit: 1 },
  { code: "VND", name: "베트남 동", decimals: 0, unit: 1000 },
  { code: "THB", name: "태국 바트", decimals: 2, unit: 1 },
  { code: "TWD", name: "대만 달러", decimals: 0, unit: 1 },
  { code: "PHP", name: "필리핀 페소", decimals: 2, unit: 1 },
  { code: "HKD", name: "홍콩 달러", decimals: 2, unit: 1 },
  { code: "SGD", name: "싱가포르 달러", decimals: 2, unit: 1 },
  { code: "CNY", name: "위안", decimals: 2, unit: 1 },
  { code: "MYR", name: "링깃", decimals: 2, unit: 1 },
  { code: "IDR", name: "루피아", decimals: 0, unit: 1000 },
  { code: "MOP", name: "파타카", decimals: 2, unit: 1 },
  { code: "GBP", name: "파운드", decimals: 2, unit: 1 },
  { code: "CHF", name: "스위스 프랑", decimals: 2, unit: 1 },
  { code: "CZK", name: "코루나", decimals: 2, unit: 1 },
  { code: "HUF", name: "포린트", decimals: 0, unit: 1 },
  { code: "DKK", name: "덴마크 크로네", decimals: 2, unit: 1 },
  { code: "SEK", name: "스웨덴 크로나", decimals: 2, unit: 1 },
  { code: "NOK", name: "노르웨이 크로네", decimals: 2, unit: 1 },
  { code: "ISK", name: "아이슬란드 크로나", decimals: 0, unit: 1 },
  { code: "TRY", name: "리라", decimals: 2, unit: 1 },
  { code: "CAD", name: "캐나다 달러", decimals: 2, unit: 1 },
  { code: "MXN", name: "멕시코 페소", decimals: 2, unit: 1 },
  { code: "AUD", name: "호주 달러", decimals: 2, unit: 1 },
  { code: "NZD", name: "뉴질랜드 달러", decimals: 2, unit: 1 },
  { code: "LAK", name: "라오스 킵", decimals: 0, unit: 1000 },
  { code: "KHR", name: "캄보디아 리엘", decimals: 0, unit: 1000 },
  { code: "MNT", name: "투그릭", decimals: 0, unit: 1000 },
  { code: "MVR", name: "루피야", decimals: 2, unit: 1 },
  { code: "AED", name: "디르함", decimals: 2, unit: 1 },
  { code: "EGP", name: "이집트 파운드", decimals: 2, unit: 1 },
  { code: "MAD", name: "모로코 디르함", decimals: 2, unit: 1 },
];

const EUR_COUNTRIES = [
  "프랑스", "이탈리아", "스페인", "독일", "네덜란드", "벨기에", "오스트리아", "그리스",
  "포르투갈", "핀란드", "아일랜드", "크로아티아",
];

const COUNTRY_CURRENCY: Record<string, string> = {
  대한민국: "KRW", 일본: "JPY", 미국: "USD", 베트남: "VND", 태국: "THB", 대만: "TWD",
  필리핀: "PHP", 홍콩: "HKD", 싱가포르: "SGD", 중국: "CNY", 말레이시아: "MYR",
  인도네시아: "IDR", 마카오: "MOP", 영국: "GBP", 스위스: "CHF", 체코: "CZK", 헝가리: "HUF",
  덴마크: "DKK", 스웨덴: "SEK", 노르웨이: "NOK", 아이슬란드: "ISK", 튀르키예: "TRY",
  캐나다: "CAD", 멕시코: "MXN", 호주: "AUD", 뉴질랜드: "NZD", 라오스: "LAK",
  캄보디아: "KHR", 몽골: "MNT", 몰디브: "MVR", 아랍에미리트: "AED", 이집트: "EGP", 모로코: "MAD",
  ...Object.fromEntries(EUR_COUNTRIES.map((c) => [c, "EUR"])),
};

export function findCurrency(code: string): Currency {
  return CURRENCIES.find((c) => c.code === code) ?? { code, name: code, decimals: 2, unit: 1 };
}

/** 여행의 기본 통화: 국내 → 원, 해외 → 그 나라 통화 (모르면 달러) */
export function tripCurrency(trip: { isDomestic?: boolean; country?: string }): string {
  if (trip.isDomestic || trip.country === "대한민국") return "KRW";
  return (trip.country && COUNTRY_CURRENCY[trip.country]) || "USD";
}
