"use client";

import { useRef, useState } from "react";
import { airportName, fetchFlights, type FlightInfo } from "@/lib/flights";
import { formatDayDate, tripDayCount } from "@/lib/date";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";
import { useKeyboardInset } from "@/lib/useKeyboardInset";
import type { Trip } from "@/types/trip";

type Props = {
  trip: Trip;
  onAdd: (legs: { flight: FlightInfo; day: number; where: "start" | "end" }[]) => void;
  onClose: () => void;
};

type Leg = "out" | "back";
type Found = { state: "idle" | "loading" | "found" | "none" | "error"; flight?: FlightInfo; message?: string };

// 너비(w-…)는 칸마다 따로 줘요 (같이 넣으면 어느 쪽이 이길지 몰라 칸이 찌그러져요)
const inputClass =
  "h-12 rounded-2xl border border-line bg-white px-3 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";

/** 날짜 → 그 여행의 Day (여행 기간 밖이면 가까운 첫날/마지막 날로) */
function dayOf(trip: Trip, ymd: string): number {
  const ms = Date.parse(`${ymd}T00:00:00Z`) - Date.parse(`${trip.startDate}T00:00:00Z`);
  const day = Math.round(ms / 86400000) + 1;
  return Math.min(Math.max(day, 1), tripDayCount(trip.startDate, trip.endDate));
}

const hm = (local: string) => local.slice(11, 16);

/**
 * [✈️ 항공권] 창 (2026-12-13 HM 님): 편명 + 날짜만 넣으면 출발·도착 공항과 시각을 찾아서
 * 가는 편은 그날 맨 앞, 오는 편은 그날 맨 끝에 (출발 공항 → 도착 공항 두 줄)
 */
export default function FlightSheet({ trip, onAdd, onClose }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  // 키패드가 올라오면 시트를 키패드 바로 위로 올리고 보이는 높이 안으로 (가려진 목록도 끌어서 보게)
  const keyboard = useKeyboardInset();
  const [numbers, setNumbers] = useState<Record<Leg, string>>({ out: "", back: "" });
  const [dates, setDates] = useState<Record<Leg, string>>({ out: trip.startDate, back: trip.endDate });
  const [found, setFound] = useState<Record<Leg, Found>>({ out: { state: "idle" }, back: { state: "idle" } });

  const clean = (s: string) => s.toUpperCase().replace(/[\s-]/g, "");
  const valid = (s: string) => /^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(clean(s));
  // 가는 편·오는 편 중 하나만 넣어도 돼요 (넣은 칸은 편명 모양이 맞아야)
  const filled = (["out", "back"] as Leg[]).filter((leg) => numbers[leg].trim() !== "");
  const canSearch = filled.length > 0 && filled.every((leg) => valid(numbers[leg]));
  const loading = found.out.state === "loading" || found.back.state === "loading";

  const search = async () => {
    const legs = filled;
    setFound({
      out: legs.includes("out") ? { state: "loading" } : { state: "idle" },
      back: legs.includes("back") ? { state: "loading" } : { state: "idle" },
    });
    // 하나씩 차례로 (무료 요금제는 1초에 한 번쯤만 받아서, 동시에 물으면 하나가 막혀요)
    for (const leg of legs) {
      try {
        const flights = await fetchFlights(clean(numbers[leg]), dates[leg]);
        setFound((prev) => ({
          ...prev,
          [leg]: flights[0] ? { state: "found", flight: flights[0] } : { state: "none" },
        }));
      } catch (err) {
        setFound((prev) => ({
          ...prev,
          [leg]: { state: "error", message: err instanceof Error ? err.message : "조회하지 못했어요" },
        }));
      }
    }
  };

  // 하나라도 찾았으면 넣을 수 있어요 (못 찾은 편은 빼고, 2026-12-13 HM 님)
  const foundLegs = (["out", "back"] as Leg[]).filter((leg) => found[leg].state === "found");
  const missedLeg = (["out", "back"] as Leg[]).some((leg) => found[leg].state === "none" || found[leg].state === "error");
  const ready = foundLegs.length > 0 && !loading;
  const addLabel =
    missedLeg && foundLegs.length === 1 ? `${foundLegs[0] === "out" ? "가는 편" : "오는 편"}만 일정에 넣기` : "일정에 넣기";
  const legPlan = (leg: Leg) => {
    const f = found[leg].flight!;
    const day = dayOf(trip, f.departure.local.slice(0, 10));
    return { flight: f, day, where: leg === "out" ? ("start" as const) : ("end" as const) };
  };

  const legInputs = (leg: Leg, label: string, hint: string) => (
    <div className="flex flex-col gap-2">
      <span className="text-sm font-semibold">
        {label} <span className="font-normal text-ink-muted">{hint}</span>
      </span>
      <div className="flex gap-2">
        <input
          aria-label={`${label} 편명`}
          value={numbers[leg]}
          onChange={(e) => {
            const value = e.target.value;
            setNumbers((prev) => ({ ...prev, [leg]: value }));
            setFound((prev) => ({ ...prev, [leg]: { state: "idle" } }));
          }}
          placeholder={leg === "out" ? "예) KE723" : "예) KE724"}
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={8}
          className={`${inputClass} min-w-0 flex-1 uppercase`}
        />
        <input
          type="date"
          aria-label={`${label} 날짜`}
          value={dates[leg]}
          onChange={(e) => {
            const value = e.target.value;
            setDates((prev) => ({ ...prev, [leg]: value }));
            setFound((prev) => ({ ...prev, [leg]: { state: "idle" } }));
          }}
          className={`${inputClass} w-[9.5rem] shrink-0`}
        />
      </div>
    </div>
  );

  const result = (leg: Leg, label: string) => {
    const r = found[leg];
    if (r.state === "idle") return null;
    if (r.state === "loading") return <p className="text-sm text-ink-muted">{label} 찾는 중…</p>;
    if (r.state === "none")
      return (
        <p className="text-sm text-red-500">
          {label}: 그 날짜에 이 편명의 비행이 없어요. 편명과 날짜를 확인해 주세요.
        </p>
      );
    if (r.state === "error") return <p className="text-sm text-red-500">{label}: {r.message}</p>;
    const plan = legPlan(leg);
    const f = r.flight!;
    return (
      <div className="rounded-2xl bg-cloud px-4 py-3">
        <p className="text-sm font-semibold">
          {label} · {f.number} <span className="font-normal text-ink-muted">{f.airline}</span>
        </p>
        <p className="mt-1 text-base">
          ✈️ {airportName(f.departure)} <b>{hm(f.departure.local)}</b> → 🛬 {airportName(f.arrival)}{" "}
          <b>{hm(f.arrival.local)}</b>
          {f.arrival.local.slice(0, 10) !== f.departure.local.slice(0, 10) && (
            <span className="text-sm text-ink-muted"> (다음 날)</span>
          )}
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          → Day {plan.day} {formatDayDate(trip.startDate, plan.day)} {plan.where === "start" ? "맨 앞" : "맨 끝"}에 2줄
        </p>
      </div>
    );
  };

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="항공권 넣기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl"
        style={
          keyboard.inset > 0 && keyboard.visibleHeight
            ? { bottom: keyboard.inset, maxHeight: Math.round(keyboard.visibleHeight * 0.92) }
            : undefined
        }
      >
        <div className="flex items-center border-b border-line px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">✈️ 항공권 넣기</h2>
            <p className="truncate text-sm text-ink-muted">편명과 날짜만 넣으면 공항과 시각을 찾아와요</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-3 ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (canSearch && !loading) search();
          }}
          className="flex flex-col gap-4 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(20px+env(safe-area-inset-bottom))]"
        >
          <p className="-mb-1 text-sm text-ink-muted">둘 중 하나만 넣어도 돼요</p>
          {legInputs("out", "가는 편", "")}
          {legInputs("back", "오는 편", "")}

          <button
            type="submit"
            disabled={!canSearch || loading}
            className="h-12 w-full rounded-2xl border-2 border-sky-deep text-base font-semibold text-sky-deep active:bg-sky-soft disabled:opacity-40"
          >
            {loading ? "찾는 중…" : "항공편 찾기"}
          </button>

          {result("out", "가는 편")}
          {result("back", "오는 편")}

          {ready && (
            <button
              type="button"
              onClick={() => onAdd(foundLegs.map(legPlan))}
              className="h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80"
            >
              {addLabel}
            </button>
          )}
          <p className="text-xs text-ink-muted/80">항공편 정보: AeroDataBox · 시각은 현지 시각(예정)</p>
        </form>
      </div>
    </div>
  );
}
