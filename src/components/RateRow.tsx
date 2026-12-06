"use client";

import { useState } from "react";
import type { ExchangeRate } from "@/types/trip";
import { findCurrency } from "@/data/currencies";
import { setExchangeRate } from "@/lib/storage";
import { todayYmd } from "@/lib/date";

// 환율 한 줄: "100엔 = 903원 · 12/6 기준(자동)" + [수정]
export default function RateRow({
  tripId,
  currency,
  rate,
}: {
  tripId: string;
  currency: string;
  rate?: ExchangeRate;
}) {
  const { name, unit } = findCurrency(currency);
  const unitLabel = `${unit === 1 ? "1" : unit.toLocaleString("ko-KR")}${name}`;
  const perUnit = rate ? Math.round(rate.krw * unit * 100) / 100 : null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(perUnit !== null ? String(perUnit) : "");

  const value = Number(draft.replace(/,/g, ""));
  const valid = draft.trim() !== "" && Number.isFinite(value) && value > 0;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    setExchangeRate(tripId, currency, { krw: value / unit, date: todayYmd(), source: "manual" });
    setEditing(false);
  };

  if (editing || !rate) {
    return (
      <form onSubmit={save} className="flex flex-wrap items-center gap-2 text-sm">
        <span className="shrink-0 font-semibold">{unitLabel} =</span>
        <input
          aria-label={`${unitLabel}은 몇 원인지`}
          inputMode="decimal"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={rate ? undefined : "직접 입력"}
          className="h-11 w-28 rounded-xl border border-line bg-white px-3 text-right text-base outline-none focus:border-sky-brand focus:ring-2 focus:ring-sky-soft"
        />
        <span>원</span>
        <button type="submit" disabled={!valid} className="h-11 rounded-xl bg-sky-deep px-3 font-semibold text-white disabled:opacity-40">
          저장
        </button>
        {rate && (
          <button type="button" onClick={() => setEditing(false)} className="h-11 px-2 font-semibold text-ink-muted">
            취소
          </button>
        )}
        {!rate && <span className="w-full text-xs text-red-500">{name} 환율이 없어서 이 통화 지출은 합계·정산에서 빠졌어요.</span>}
      </form>
    );
  }

  const [, m, d] = rate.date.split("-").map(Number);
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>
        <span className="font-semibold">
          {unitLabel} = {perUnit!.toLocaleString("ko-KR")}원
        </span>{" "}
        <span className="text-ink-muted">
          · {m}/{d} {rate.source === "auto" ? "자동" : "직접 입력"}
        </span>
      </span>
      <button
        type="button"
        onClick={() => {
          setDraft(String(perUnit));
          setEditing(true);
        }}
        className="h-11 shrink-0 px-2 font-semibold text-sky-deep"
      >
        수정
      </button>
    </div>
  );
}
