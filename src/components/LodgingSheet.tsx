"use client";

import { useRef, useState } from "react";
import PlaceSearch from "@/components/PlaceSearch";
import { formatDayDate } from "@/lib/date";
import type { LatLng, MapProvider } from "@/lib/maps/config";
import type { PickedPlace } from "@/lib/maps/placeSearch";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";
import type { Trip } from "@/types/trip";

type Props = {
  trip: Trip;
  provider: MapProvider;
  center?: LatLng;
  dayCount: number;
  onAdd: (lodging: PickedPlace, checkInDay: number, checkOutDay: number) => void;
  onClose: () => void;
};

const inputClass =
  "w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";

/**
 * [🏨 숙소] 창 (2026-12-13 HM 님)
 * ① 숙박 시설만 검색해서 고르기 → ② 체크인 Day → 체크아웃 Day 고르기(두 번 누르기)
 * → ③ 어디에 들어가는지 미리 보고 [일정에 넣기]
 * 묵는 날 맨 끝 + 다음 날 맨 앞, 시각은 넣지 않아요
 */
export default function LodgingSheet({ trip, provider, center, dayCount, onAdd, onClose }: Props) {
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  const [picked, setPicked] = useState<PickedPlace | null>(null);
  // 처음엔 여행 전체(첫날 체크인 → 마지막 날 체크아웃)
  const [checkIn, setCheckIn] = useState(1);
  const [checkOut, setCheckOut] = useState<number | null>(dayCount > 1 ? dayCount : null);
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);

  // 여행 기간 달력처럼: 체크인이 정해져 있고 체크아웃이 없으면 → 뒤 날짜를 누르면 체크아웃
  // 그 밖엔 누른 날이 새 체크인 (체크아웃은 다시 고르기)
  const tapDay = (day: number) => {
    if (checkOut === null && day > checkIn) setCheckOut(day);
    else {
      setCheckIn(day);
      setCheckOut(null);
    }
  };

  const nights = checkOut === null ? 0 : checkOut - checkIn;
  const preview: { day: number; where: string }[] = [];
  if (checkOut !== null) {
    for (let d = checkIn; d <= checkOut; d++) {
      const where = [d > checkIn ? "맨 앞" : null, d < checkOut ? "맨 끝" : null].filter(Boolean).join(" · ");
      preview.push({ day: d, where });
    }
  }

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="숙소 넣기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl">
        <div className="flex items-center border-b border-line px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{picked ? `🏨 ${picked.name}` : "숙소 넣기"}</h2>
            <p className="truncate text-sm text-ink-muted">
              {picked ? picked.address || "묵는 날을 골라 주세요" : "숙소를 검색해서 골라 주세요"}
            </p>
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

        <div className="flex flex-col gap-4 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(20px+env(safe-area-inset-bottom))]">
          {!picked ? (
            // ① 숙소 찾기 (검색 목록이 아래로 펼쳐질 자리를 남겨 둬요)
            <div className="min-h-[22rem]">
              <PlaceSearch
                provider={provider}
                center={center}
                inputClass={inputClass}
                scope="lodging"
                placeholder={provider === "google" ? "숙소 이름 검색 (구글 지도)" : "숙소 이름 검색 (카카오맵)"}
                emptyText="숙박 시설 중에 찾지 못했어요. 이름을 조금 바꿔 보세요."
                autoFocus
                onPick={setPicked}
              />
            </div>
          ) : dayCount < 2 ? (
            <p className="rounded-2xl bg-cloud px-4 py-4 text-sm text-ink-muted">
              당일치기 여행이라 묵는 날이 없어요. 여행 기간을 늘리면 숙소를 넣을 수 있어요.
            </p>
          ) : (
            <>
              {/* ② 묵는 날 고르기 */}
              <div>
                <p className="mb-2 text-sm font-semibold">
                  체크인 → 체크아웃 날을 눌러요{" "}
                  <span className="font-normal text-ink-muted">
                    {checkOut === null ? "(체크아웃 날을 골라 주세요)" : `· ${nights}박`}
                  </span>
                </p>
                <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1" role="group" aria-label="묵는 날">
                  {days.map((d) => {
                    const isIn = d === checkIn;
                    const isOut = d === checkOut;
                    const inside = checkOut !== null && d > checkIn && d < checkOut;
                    return (
                      <button
                        key={d}
                        type="button"
                        aria-pressed={isIn || isOut || inside}
                        onClick={() => tapDay(d)}
                        className={`flex h-16 w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-2xl border text-sm ${
                          isIn || isOut
                            ? "border-sky-deep bg-sky-deep text-white"
                            : inside
                              ? "border-sky-soft bg-sky-soft text-sky-deep"
                              : "border-line bg-white text-ink"
                        }`}
                      >
                        <span className="font-bold">Day {d}</span>
                        <span className="text-xs opacity-80">{formatDayDate(trip.startDate, d)}</span>
                        <span className="text-[10px] font-semibold">{isIn ? "체크인" : isOut ? "체크아웃" : ""}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ③ 미리 보기 */}
              {checkOut !== null && (
                <div className="rounded-2xl bg-cloud px-4 py-3">
                  <p className="mb-1 text-sm font-semibold">이렇게 들어가요</p>
                  <ul className="flex flex-col gap-1 text-sm">
                    {preview.map((p) => (
                      <li key={p.day} className="flex gap-2">
                        <span className="w-14 shrink-0 font-semibold text-ink-muted">Day {p.day}</span>
                        <span className="w-20 shrink-0 text-ink-muted">{p.where}</span>
                        <span className="min-w-0 truncate">🏨 {picked.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <button
                type="button"
                disabled={checkOut === null}
                onClick={() => checkOut !== null && onAdd(picked, checkIn, checkOut)}
                className="h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80 disabled:opacity-40"
              >
                일정에 넣기
              </button>
              <button
                type="button"
                onClick={() => setPicked(null)}
                className="-mt-2 h-11 text-sm font-semibold text-ink-muted active:text-ink"
              >
                다른 숙소 찾기
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
