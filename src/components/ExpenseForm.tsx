"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EXPENSE_CATEGORIES, type ExpenseCategory, type ExpenseInput, type Trip } from "@/types/trip";
import { CURRENCIES, findCurrency, tripCurrency } from "@/data/currencies";
import { fetchKrwRate } from "@/lib/exchangeRate";
import { formatMoney, roundAmount, toKrw } from "@/lib/money";
import { setExchangeRate, useConnection } from "@/lib/storage";

export const EXPENSE_ICONS: Record<ExpenseCategory, string> = {
  식비: "🍜",
  교통: "🚃",
  숙소: "🏨",
  쇼핑: "🛍",
  관광: "🎡",
  기타: "💳",
};

/** 고를 수 있는 사람 한 명 (key = 계정 id 또는 "하영") */
export type PersonOption = { key: string; label: string };

type DayOption = { value: number; label: string };

type ExpenseFormProps = {
  trip: Trip;
  dayOptions: DayOption[];
  initial: Partial<ExpenseInput> & { day: number };
  people: PersonOption[]; // 낸 사람·누구 몫에 나오는 사람 (나 먼저)
  me: string; // 내 계정 id (새 지출의 "낸 사람" 기본값)
  alone: boolean; // 아직 나 혼자인 여행이면 초대 안내를 보여줘요
  submitLabel: string;
  onSubmit: (input: ExpenseInput) => void;
};

// 칸 공통 모양 (폭은 칸마다 따로: 같이 넣으면 w-full이 다른 폭 설정을 덮어써요)
const fieldBase =
  "h-12 rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";
const inputClass = `${fieldBase} w-full`;

const choiceClass = (on: boolean) =>
  `h-12 rounded-2xl border text-sm font-semibold transition-colors ${
    on ? "border-sky-deep bg-sky-soft text-sky-deep" : "border-line bg-white text-ink-muted"
  }`;

// "12,000" / "12.5" → 숫자 (잘못되면 NaN)
const parseAmount = (text: string) => Number(text.replace(/,/g, "").trim());

// 통화 고르기 목록: 이 여행 통화 → 원 → 달러 → 나머지
function currencyOptions(first: string) {
  const order = [first, "KRW", "USD"];
  const head = order.filter((c, i) => order.indexOf(c) === i).map(findCurrency);
  return [...head, ...CURRENCIES.filter((c) => !order.includes(c.code))];
}

// 지출 추가·수정 화면에서 같이 쓰는 입력 양식
export default function ExpenseForm({
  trip,
  dayOptions,
  initial,
  people,
  me,
  alone,
  submitLabel,
  onSubmit,
}: ExpenseFormProps) {
  const defaultCurrency = tripCurrency(trip);
  const [amountText, setAmountText] = useState(initial.amount !== undefined ? String(initial.amount) : "");
  const [currency, setCurrency] = useState(initial.currency ?? defaultCurrency);
  const [title, setTitle] = useState(initial.title ?? "");
  const [category, setCategory] = useState<ExpenseCategory | null>(initial.category ?? null);
  const [paidBy, setPaidBy] = useState(initial.paidBy ?? me);
  // 처음엔 모두의 몫 (새 지출)
  const [splitAmong, setSplitAmong] = useState<string[]>(initial.splitAmong ?? people.map((p) => p.key));
  const allSelected = people.every((p) => splitAmong.includes(p.key));
  const toggleSplit = (key: string) =>
    setSplitAmong((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  const [day, setDay] = useState(initial.day);
  const [memo, setMemo] = useState(initial.memo ?? "");

  // 외화인데 환율이 없으면 자동으로 받아와서 여행에 저장 (실패하면 안내)
  const hasRate = currency === "KRW" || Boolean(trip.exchangeRates?.[currency]);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (hasRate) return;
    let cancelled = false;
    fetchKrwRate(currency).then((rate) => {
      if (cancelled) return;
      if (rate) setExchangeRate(trip.id, currency, rate);
      else setFailedFor(currency);
    });
    return () => {
      cancelled = true;
    };
  }, [currency, hasRate, trip.id, retry]);

  const amount = parseAmount(amountText);
  const amountValid = amountText.trim() !== "" && Number.isFinite(amount) && amount > 0;
  const krw = amountValid ? toKrw(amount, currency, trip.exchangeRates) : null;
  const canSubmit = amountValid && title.trim() !== "" && category !== null && splitAmong.length > 0;
  // 인터넷이 끊기면 저장 버튼만 잠가요 (쓰던 내용은 그대로)
  const { offline } = useConnection();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (offline) return;
    if (!canSubmit || category === null) return;
    onSubmit({
      amount: roundAmount(amount, currency),
      currency,
      title: title.trim(),
      category,
      paidBy,
      // 화면에 보이는 순서대로 저장
      splitAmong: people.map((p) => p.key).filter((k) => splitAmong.includes(k)),
      day,
      memo: memo.trim() || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">금액</span>
        <div className="flex gap-2">
          <input
            aria-label="금액"
            inputMode="decimal"
            value={amountText}
            onChange={(e) => setAmountText(e.target.value)}
            placeholder="0"
            className={`${fieldBase} min-w-0 flex-1 text-right text-lg font-semibold`}
          />
          <select
            aria-label="통화"
            value={currency}
            onChange={(e) => {
              setCurrency(e.target.value);
              setFailedFor(null);
            }}
            className={`${fieldBase} w-32 shrink-0 appearance-none px-2 text-center`}
          >
            {currencyOptions(defaultCurrency).map((c) => (
              <option key={c.code} value={c.code}>
                {c.code} {c.name}
              </option>
            ))}
          </select>
        </div>
        {/* 원화로 얼마인지 바로 보여주기 */}
        {currency !== "KRW" && (
          <p className="text-right text-sm text-ink-muted" aria-live="polite">
            {!hasRate ? (
              failedFor === currency ? (
                <>
                  환율을 받지 못했어요.{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setFailedFor(null);
                      setRetry((r) => r + 1);
                    }}
                    className="h-11 font-semibold text-sky-deep"
                  >
                    다시 받기
                  </button>{" "}
                  (가계부 화면에서 직접 넣을 수도 있어요)
                </>
              ) : (
                "환율 받는 중…"
              )
            ) : krw !== null ? (
              <>≈ {formatMoney(Math.round(krw), "KRW")}</>
            ) : (
              `1 ${currency} ≈ ${formatMoney(trip.exchangeRates![currency].krw, "KRW")}`
            )}
          </p>
        )}
        {amountText.trim() !== "" && !amountValid && (
          <p className="text-sm font-medium text-red-500" role="alert">
            금액은 0보다 큰 숫자로 넣어 주세요.
          </p>
        )}
      </div>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">항목</span>
        <input
          className={inputClass}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="예) 이치란 라멘"
          maxLength={40}
        />
      </label>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">분류</legend>
        <div className="grid grid-cols-3 gap-2">
          {EXPENSE_CATEGORIES.map((c) => (
            <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={choiceClass(category === c)}>
              <span aria-hidden>{EXPENSE_ICONS[c]}</span> {c}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">낸 사람</legend>
        <div className="grid grid-cols-2 gap-2">
          {people.map((p) => (
            <button
              key={p.key}
              type="button"
              aria-pressed={paidBy === p.key}
              onClick={() => setPaidBy(p.key)}
              className={`${choiceClass(paidBy === p.key)} truncate px-2`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold">
          누구 몫 <span className="font-normal text-ink-muted">(고른 사람끼리 똑같이 나눠요)</span>
        </legend>
        <div className="grid grid-cols-2 gap-2">
          {people.length > 1 && (
            <button
              type="button"
              aria-pressed={allSelected}
              onClick={() => setSplitAmong(allSelected ? [] : people.map((p) => p.key))}
              className={`${choiceClass(allSelected)} col-span-2`}
            >
              모두 ({people.length}명)
            </button>
          )}
          {people.map((p) => {
            const on = splitAmong.includes(p.key);
            return (
              <button
                key={p.key}
                type="button"
                aria-pressed={on}
                onClick={() => toggleSplit(p.key)}
                className={`${choiceClass(on)} truncate px-2`}
              >
                {on ? "✓ " : ""}
                {p.label}
              </button>
            );
          })}
        </div>
        {splitAmong.length === 0 ? (
          <p className="mt-2 text-sm font-medium text-red-500" role="alert">
            한 명 이상 골라 주세요.
          </p>
        ) : (
          amountValid &&
          krw !== null &&
          splitAmong.length > 1 && (
            <p className="mt-2 text-right text-sm text-ink-muted">
              한 사람당 약 {formatMoney(Math.round(krw / splitAmong.length), "KRW")}
            </p>
          )
        )}
        {alone && (
          <p className="mt-2 text-sm text-ink-muted">
            함께 가는 사람을{" "}
            <Link href={`/trips/${trip.id}/members`} className="font-semibold text-sky-deep underline">
              초대
            </Link>
            하면 같이 나눠서 정산할 수 있어요.
          </p>
        )}
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">언제</span>
        <select className={`${inputClass} appearance-none`} value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {dayOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          메모 <span className="font-normal text-ink-muted">(선택)</span>
        </span>
        <textarea
          className={`${inputClass} h-auto min-h-20 py-3`}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          maxLength={200}
          rows={2}
        />
      </label>

      <button
        type="submit"
        disabled={!canSubmit || offline}
        className="mt-2 h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-40"
      >
        {submitLabel}
      </button>
      {offline && (
        <p role="status" className="-mt-2 text-center text-sm text-ink-muted">
          인터넷이 끊겨서 지금은 저장할 수 없어요. 쓰던 내용은 그대로 있고, 연결되면 저장할 수 있어요.
        </p>
      )}
    </form>
  );
}
