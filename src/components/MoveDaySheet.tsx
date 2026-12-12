"use client";

import { useRef } from "react";
import { formatDayDate } from "@/lib/date";
import { dayColor } from "@/lib/maps/config";
import type { Place, Trip } from "@/types/trip";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";

type Props = {
  trip: Trip;
  place: Place;
  dayCount: number;
  countOf: (day: number) => number; // 그 Day의 장소 수
  onPick: (day: number) => void;
  onClose: () => void;
};

/** 장소 메뉴 → [다른 Day로 옮기기]: Day를 고르면 그 Day의 맨 뒤로 옮겨요 */
export default function MoveDaySheet({ trip, place, dayCount, countOf, onPick, onClose }: Props) {
  // 팝업이 떠 있는 동안 뒤 화면이 움직이지 않게
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);
  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="옮길 Day 고르기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[80dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl">
        <div className="flex items-center border-b border-line px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">다른 Day로 옮기기</h2>
            <p className="truncate text-sm text-ink-muted">{place.name} → 고른 Day의 맨 뒤로</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-3 ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <ul className="flex flex-col gap-2 overflow-y-auto overscroll-contain px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))]">
          {days.map((day) => {
            const here = day === place.day;
            return (
              <li key={day}>
                <button
                  type="button"
                  disabled={here}
                  onClick={() => onPick(day)}
                  className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-line px-4 text-left active:bg-sky-soft disabled:bg-cloud"
                >
                  <span
                    aria-hidden
                    className="h-3 w-3 shrink-0 rounded-full"
                    style={{ backgroundColor: dayColor(day) }}
                  />
                  <span className="text-base font-bold">Day {day}</span>
                  <span className="text-sm text-ink-muted">{formatDayDate(trip.startDate, day)}</span>
                  <span className="ml-auto text-sm text-ink-muted">{here ? "지금 여기" : `${countOf(day)}곳`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
