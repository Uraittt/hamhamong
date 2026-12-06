// 돈 계산 도구: 금액 표시, 원화 환산, 정산

import type { Expense, ExchangeRate, Person } from "@/types/trip";
import { findCurrency } from "@/data/currencies";

/** "¥2,960" / "₩26,700" / "US$12.50" */
export function formatMoney(amount: number, currency: string): string {
  const { decimals } = findCurrency(currency);
  try {
    return new Intl.NumberFormat("ko-KR", {
      style: "currency",
      currency,
      // "JP¥", "US$" 대신 짧은 기호 "¥", "$" (통화는 화면에서 따로 구분돼요)
      currencyDisplay: "narrowSymbol",
      minimumFractionDigits: 0,
      maximumFractionDigits: decimals,
    }).format(amount);
  } catch {
    return `${amount.toLocaleString("ko-KR")} ${currency}`;
  }
}

/** 원화로 바꾼 금액 (환율이 없으면 null) */
export function toKrw(amount: number, currency: string, rates: Record<string, ExchangeRate> | undefined): number | null {
  if (currency === "KRW") return amount;
  const rate = rates?.[currency];
  return rate ? amount * rate.krw : null;
}

/** 금액을 그 통화 자릿수에 맞게 반올림 (원·엔은 정수) */
export function roundAmount(amount: number, currency: string): number {
  const factor = 10 ** findCurrency(currency).decimals;
  return Math.round(amount * factor) / factor;
}

export type BudgetSummary = {
  totalKrw: number; // 원화로 바꾼 총 지출 (환율 없는 것 제외)
  byCurrency: { currency: string; amount: number }[]; // 통화별 실제 쓴 돈
  missingRates: string[]; // 환율이 없어서 합계에서 빠진 통화
  paid: Record<Person, number>; // 사람별 낸 돈 (원화)
  share: Record<Person, number>; // 사람별 몫 (원화)
  transfer: { from: Person; to: Person; amount: number } | null; // 누가 누구에게 보내면 끝
};

/**
 * 가계부 요약과 정산
 * - 둘이: 반씩 / 나만·하영만: 그 사람이 전부
 * - 나의 (낸 돈 - 내 몫)이 +면 하영이 나에게, -면 내가 하영에게 보냄
 */
export function summarize(expenses: Expense[], rates: Record<string, ExchangeRate> | undefined): BudgetSummary {
  const paid: Record<Person, number> = { 나: 0, 하영: 0 };
  const share: Record<Person, number> = { 나: 0, 하영: 0 };
  const byCurrency = new Map<string, number>();
  const missing = new Set<string>();
  let totalKrw = 0;

  for (const e of expenses) {
    byCurrency.set(e.currency, (byCurrency.get(e.currency) ?? 0) + e.amount);
    const krw = toKrw(e.amount, e.currency, rates);
    if (krw === null) {
      missing.add(e.currency);
      continue;
    }
    totalKrw += krw;
    paid[e.paidBy] += krw;
    if (e.splitWith === "둘이") {
      share.나 += krw / 2;
      share.하영 += krw / 2;
    } else {
      share[e.splitWith] += krw;
    }
  }

  const balance = Math.round(paid.나 - share.나); // 원 단위 반올림
  const transfer =
    balance > 0
      ? { from: "하영" as const, to: "나" as const, amount: balance }
      : balance < 0
        ? { from: "나" as const, to: "하영" as const, amount: -balance }
        : null;

  return {
    totalKrw: Math.round(totalKrw),
    // 원화 먼저, 나머지는 많이 쓴 통화 순
    byCurrency: [...byCurrency.entries()]
      .map(([currency, amount]) => ({ currency, amount: roundAmount(amount, currency) }))
      .sort((a, b) => (a.currency === "KRW" ? -1 : b.currency === "KRW" ? 1 : 0)),
    missingRates: [...missing],
    paid: { 나: Math.round(paid.나), 하영: Math.round(paid.하영) },
    share: { 나: Math.round(share.나), 하영: Math.round(share.하영) },
    transfer,
  };
}
