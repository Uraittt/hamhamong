// 환율 받아오기: open.er-api.com (무료, 키 없음)
// 보내는 정보는 "JPY" 같은 통화 이름뿐이에요.
// 이 서비스는 출처 표시를 요청해서, 가계부 화면에 "환율: ExchangeRate-API" 링크를 둬요.

import type { ExchangeRate } from "@/types/trip";

export const EXCHANGE_RATE_ATTRIBUTION_URL = "https://www.exchangerate-api.com";

/** 외화 1단위가 몇 원인지 받아오기. 실패하면 null */
export async function fetchKrwRate(currency: string): Promise<ExchangeRate | null> {
  try {
    const res = await fetch(`https://open.er-api.com/v6/latest/${encodeURIComponent(currency)}`);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      result?: string;
      rates?: Record<string, number>;
      time_last_update_unix?: number;
    };
    const krw = json.rates?.KRW;
    if (json.result !== "success" || !krw) return null;
    const updated = json.time_last_update_unix ? new Date(json.time_last_update_unix * 1000) : new Date();
    return { krw, date: updated.toLocaleDateString("sv"), source: "auto" };
  } catch {
    return null; // 인터넷이 안 되는 등
  }
}
