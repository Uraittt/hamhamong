// 돈 계산 도구: 금액 표시, 원화 환산, 정산

import type { Expense, ExchangeRate } from "@/types/trip";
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

export type Transfer = { from: string; to: string; amount: number }; // 사람은 계정 id(또는 "하영")

export type BudgetSummary = {
  totalKrw: number; // 원화로 바꾼 총 지출 (환율 없는 것 제외)
  byCurrency: { currency: string; amount: number }[]; // 통화별 실제 쓴 돈
  missingRates: string[]; // 환율이 없어서 합계에서 빠진 통화
  paid: Record<string, number>; // 사람별 낸 돈 (원화)
  share: Record<string, number>; // 사람별 몫 (원화)
  transfers: Transfer[]; // 이대로 보내면 정산 끝 (최대 사람 수 - 1번)
};

/** 정해진 순서(계정 id 글자순)로 줄 세우기: 두 폰에서 계산 결과가 똑같이 나오게 */
const byKey = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/**
 * 가계부 요약과 정산
 * - 지출마다 원화로 바꿔 원 단위로 반올림
 * - "누구 몫"으로 고른 사람끼리 1/N. 나누어떨어지지 않는 1~2원은 정해진 순서대로 1원씩 더 내요
 *   → 모든 사람의 (낸 돈 - 몫)을 더하면 정확히 0
 * - 받을 사람과 보낼 사람을 큰 금액부터 짝지어 보낼 횟수를 줄여요
 */
export function summarize(
  expenses: Expense[],
  rates: Record<string, ExchangeRate> | undefined,
  people: string[] = [],
): BudgetSummary {
  const paid: Record<string, number> = {};
  const share: Record<string, number> = {};
  for (const p of people) {
    paid[p] = 0;
    share[p] = 0;
  }
  const byCurrency = new Map<string, number>();
  const missing = new Set<string>();
  let totalKrw = 0;

  for (const e of expenses) {
    byCurrency.set(e.currency, (byCurrency.get(e.currency) ?? 0) + e.amount);
    const exact = toKrw(e.amount, e.currency, rates);
    if (exact === null) {
      missing.add(e.currency);
      continue;
    }
    const krw = Math.round(exact);
    totalKrw += krw;
    paid[e.paidBy] = (paid[e.paidBy] ?? 0) + krw;

    const among = [...new Set(e.splitAmong.length > 0 ? e.splitAmong : [e.paidBy])].sort(byKey);
    const base = Math.floor(krw / among.length);
    const extra = krw - base * among.length; // 남는 원
    among.forEach((p, i) => {
      share[p] = (share[p] ?? 0) + base + (i < extra ? 1 : 0);
    });
  }

  for (const p of Object.keys(share)) paid[p] ??= 0;
  for (const p of Object.keys(paid)) share[p] ??= 0;

  // 받을 돈(+) / 보낼 돈(-)
  const keys = Object.keys(paid).sort(byKey);
  const creditors = keys.map((p) => ({ p, left: paid[p] - share[p] })).filter((x) => x.left > 0);
  const debtors = keys.map((p) => ({ p, left: share[p] - paid[p] })).filter((x) => x.left > 0);
  const bigFirst = (a: { p: string; left: number }, b: { p: string; left: number }) =>
    b.left - a.left || byKey(a.p, b.p);
  const transfers: Transfer[] = [];
  while (creditors.length > 0 && debtors.length > 0) {
    creditors.sort(bigFirst);
    debtors.sort(bigFirst);
    const c = creditors[0];
    const d = debtors[0];
    const amount = Math.min(c.left, d.left);
    transfers.push({ from: d.p, to: c.p, amount });
    c.left -= amount;
    d.left -= amount;
    if (c.left === 0) creditors.shift();
    if (d.left === 0) debtors.shift();
  }

  return {
    totalKrw,
    // 원화 먼저, 나머지는 많이 쓴 통화 순
    byCurrency: [...byCurrency.entries()]
      .map(([currency, amount]) => ({ currency, amount: roundAmount(amount, currency) }))
      .sort((a, b) => (a.currency === "KRW" ? -1 : b.currency === "KRW" ? 1 : 0)),
    missingRates: [...missing],
    paid,
    share,
    transfers,
  };
}
