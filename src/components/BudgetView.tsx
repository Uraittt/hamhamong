"use client";

import Link from "next/link";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import EmptyState from "@/components/EmptyState";
import ExpenseRow from "@/components/ExpenseRow";
import OtherTripLink from "@/components/OtherTripLink";
import PageHeader from "@/components/PageHeader";
import RateRow from "@/components/RateRow";
import { tripCurrency } from "@/data/currencies";
import { EXCHANGE_RATE_ATTRIBUTION_URL } from "@/lib/exchangeRate";
import { formatMoney, summarize, toKrw } from "@/lib/money";
import { getCurrentTrip, getTripExpenses, useAppData } from "@/lib/storage";
import { formatDayDate, todayTripDay, tripDayCount } from "@/lib/date";
import { getTripMembers, personLabel, settlementPeople, splitShort } from "@/lib/people";
import type { Expense } from "@/types/trip";

const cardClass = "rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgba(24,119,192,0.06)]";

// 가계부 탭 전체: 총 지출·환율 → 정산 → 날짜별 지출 목록
export default function BudgetView() {
  const data = useAppData();
  const trip = data ? getCurrentTrip(data) : null;

  if (!data || !trip) {
    return (
      <>
        <PageHeader title="가계부" />
        <main className="px-5">
          <CurrentTripNotice
            icon="💰"
            noTripDescription="여행을 만들면 쓴 돈과 결제자를 기록하고 정산할 수 있어요."
            comingSoon=""
          />
        </main>
      </>
    );
  }

  const expenses = getTripExpenses(data, trip.id);
  const people = settlementPeople(data, trip.id);
  const summary = summarize(expenses, trip.exchangeRates, people);
  const label = (key: string) => personLabel(data, trip.id, key);
  const alone = getTripMembers(data, trip.id).length <= 1;
  const dayCount = tripDayCount(trip.startDate, trip.endDate);
  // 환율을 보여줄 외화: 쓴 외화 (없으면 여행 나라 통화)
  const foreign = [...new Set([...expenses.map((e) => e.currency), tripCurrency(trip)])].filter((c) => c !== "KRW");
  const usedForeign = foreign.filter((c) => expenses.some((e) => e.currency === c));

  // 날짜별로 묶기: 여행 전 / Day N / 날짜 미정(여행 기간을 줄여서 넘친 것)
  const groups = new Map<string, { label: string; items: Expense[] }>();
  for (const e of expenses) {
    const key = e.day > dayCount ? "none" : String(e.day);
    const label = e.day === 0 ? "여행 전" : e.day > dayCount ? "날짜 미정" : `Day ${e.day} · ${formatDayDate(trip.startDate, e.day)}`;
    if (!groups.has(key)) groups.set(key, { label, items: [] });
    groups.get(key)!.items.push(e);
  }
  const groupTotal = (items: Expense[]) =>
    Math.round(items.reduce((sum, e) => sum + (toKrw(e.amount, e.currency, trip.exchangeRates) ?? 0), 0));

  const addDay = todayTripDay(trip.startDate, trip.endDate);
  const addHref = addDay ? `/budget/new?day=${addDay}` : "/budget/new";

  return (
    <>
      <PageHeader title="가계부" subtitle={trip.title} />
      <main className="flex flex-col gap-4 px-5 pb-8">
        <OtherTripLink className="-mb-2" />
        {expenses.length === 0 ? (
          <EmptyState icon="💰" title="아직 지출이 없어요" description="쓴 돈을 적으면 원화로 합계를 내고, 누가 누구에게 얼마를 보내면 되는지 알려줘요.">
            <Link href={addHref} className="flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white">
              + 지출 추가
            </Link>
          </EmptyState>
        ) : (
          <>
            {/* 총 지출 + 환율 */}
            <section aria-label="총 지출" className={cardClass}>
              <p className="text-sm text-ink-muted">총 지출 (원화 환산)</p>
              <p className="mt-1 text-2xl font-bold">{formatMoney(summary.totalKrw, "KRW")}</p>
              {summary.byCurrency.length > 1 || summary.byCurrency[0]?.currency !== "KRW" ? (
                <p className="mt-1 text-sm text-ink-muted">
                  {summary.byCurrency.map((c) => formatMoney(c.amount, c.currency)).join(" + ")}
                </p>
              ) : null}
              {usedForeign.length > 0 && (
                <div className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
                  {usedForeign.map((c) => (
                    <RateRow key={`${c}-${trip.exchangeRates?.[c]?.krw ?? "none"}`} tripId={trip.id} currency={c} rate={trip.exchangeRates?.[c]} />
                  ))}
                  <a href={EXCHANGE_RATE_ATTRIBUTION_URL} target="_blank" rel="noopener noreferrer" className="self-start text-xs text-ink-muted/70 underline">
                    환율 정보: ExchangeRate-API
                  </a>
                </div>
              )}
            </section>

            {/* 정산 */}
            <section aria-labelledby="settle-title" className={cardClass}>
              <h2 id="settle-title" className="text-sm font-semibold text-ink-muted">
                💸 정산
              </h2>
              {summary.transfers.length > 0 ? (
                <ul className="mt-1 flex flex-col gap-1">
                  {summary.transfers.map((t) => (
                    <li key={`${t.from}-${t.to}`} className="text-lg font-bold">
                      {label(t.from)} → {label(t.to)}{" "}
                      <span className="text-sky-deep">{formatMoney(t.amount, "KRW")}</span>
                    </li>
                  ))}
                  <li className="text-sm text-ink-muted">이대로 보내면 정산 끝!</li>
                </ul>
              ) : (
                <p className="mt-1 text-lg font-bold">정산할 돈이 없어요 👍</p>
              )}
              <dl className="mt-3 grid grid-cols-[minmax(0,auto)_1fr_1fr] gap-x-3 gap-y-1 text-sm">
                <span />
                <dt className="text-right text-ink-muted">낸 돈</dt>
                <dt className="text-right text-ink-muted">몫</dt>
                {people.map((p) => (
                  <div key={p} className="contents">
                    <dt className="truncate font-semibold">{label(p)}</dt>
                    <dd className="text-right">{formatMoney(summary.paid[p], "KRW")}</dd>
                    <dd className="text-right">{formatMoney(summary.share[p], "KRW")}</dd>
                  </div>
                ))}
              </dl>
              {alone && (
                <p className="mt-3 text-sm text-ink-muted">
                  함께 가는 사람을{" "}
                  <Link href={`/trips/${trip.id}/members`} className="font-semibold text-sky-deep underline">
                    초대
                  </Link>
                  하면 같이 나눠서 정산할 수 있어요.
                </p>
              )}
              {summary.missingRates.length > 0 && (
                <p className="mt-2 text-xs text-red-500">환율이 없는 통화({summary.missingRates.join(", ")})는 계산에서 빠졌어요.</p>
              )}
            </section>

            <Link href={addHref} className="flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80">
              + 지출 추가
            </Link>

            {[...groups.entries()].map(([key, group]) => (
              <section key={key} aria-label={group.label} className="flex flex-col gap-2">
                <h2 className="flex items-baseline justify-between pt-2">
                  <span className="text-base font-bold">{group.label}</span>
                  <span className="text-sm text-ink-muted">{formatMoney(groupTotal(group.items), "KRW")}</span>
                </h2>
                <ul className="flex flex-col gap-2">
                  {group.items.map((e) => (
                    <ExpenseRow
                      key={e.id}
                      expense={e}
                      rates={trip.exchangeRates}
                      payerLabel={label(e.paidBy)}
                      splitLabel={splitShort(data, trip.id, e.splitAmong)}
                    />
                  ))}
                </ul>
              </section>
            ))}
          </>
        )}
      </main>
    </>
  );
}
