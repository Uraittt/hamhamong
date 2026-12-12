"use client";

import { useEffect, useRef, useState } from "react";
import { formatDuration, formatShort, todayYmd, ymdOf } from "@/lib/date";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";

type Props = {
  startDate: string; // 이미 고른 날짜 (없으면 "")
  endDate: string;
  onDone: (startDate: string, endDate: string) => void;
  onClose: () => void;
};

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

type Month = { year: number; month: number }; // month: 1~12

// 기준 달 앞뒤로 몇 달을 보여줄지
const MONTHS_BEFORE = 6;
const MONTHS_AFTER = 18;

function addMonths(m: Month, n: number): Month {
  const total = m.year * 12 + (m.month - 1) + n;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

function monthOf(ymd: string): Month {
  const [y, m] = ymd.split("-").map(Number);
  return { year: y, month: m };
}

/**
 * 여행 기간 고르기 달력 (아래에서 올라오는 창).
 * 항공권 예매처럼: 첫 번째로 누른 날 = 시작일, 두 번째로 누른 날 = 종료일.
 * 시작일보다 앞의 날을 누르면 그 날이 새 시작일, 같은 날을 두 번 누르면 당일치기.
 */
export default function DateRangeSheet({ startDate, endDate, onDone, onClose }: Props) {
  // 팝업이 떠 있는 동안 뒤 화면이 움직이지 않게
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  const [start, setStart] = useState(startDate);
  const [end, setEnd] = useState(endDate);
  const today = todayYmd();
  const anchor = monthOf(startDate || today);
  const months = Array.from({ length: MONTHS_BEFORE + MONTHS_AFTER + 1 }, (_, i) => addMonths(anchor, i - MONTHS_BEFORE));
  const anchorRef = useRef<HTMLElement>(null);
  // 닫기 함수가 바뀌어도 아래 효과(처음 위치로 스크롤)가 다시 돌지 않게 따로 보관
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  // 열리면 고른 달(없으면 이번 달)이 보이게, 뒤 화면 스크롤 막기, Esc로 닫기
  useEffect(() => {
    anchorRef.current?.scrollIntoView({ block: "start" });
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const pick = (ymd: string) => {
    if (start === "" || end !== "") {
      // 처음 고르거나, 이미 기간을 다 골랐으면 새로 시작
      setStart(ymd);
      setEnd("");
    } else if (ymd < start) {
      setStart(ymd); // 시작일보다 앞이면 그 날이 새 시작일
    } else {
      setEnd(ymd);
    }
  };

  const thisYear = new Date().getFullYear();
  const label = (ymd: string) => formatShort(ymd, Number(ymd.slice(0, 4)) !== thisYear);
  const guide = start === "" ? "시작일을 골라 주세요" : end === "" ? "종료일을 골라 주세요" : null;

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="여행 기간 고르기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex h-[85dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl">
        {/* 제목 + 지금 고른 기간 */}
        <div className="border-b border-line px-5 pt-3 pb-3">
          <div className="flex items-center">
            <h2 className="text-lg font-bold">여행 기간</h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="닫기"
              className="-mr-3 ml-auto flex h-11 w-11 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            </button>
          </div>
          <p className="mt-1 min-h-6 text-[15px]" aria-live="polite">
            {start !== "" && <span className="font-semibold">{label(start)}</span>}
            {start !== "" && end !== start && <span className="text-ink-muted"> ~ </span>}
            {end !== "" && end !== start && <span className="font-semibold">{label(end)}</span>}
            {end !== "" && <span className="font-semibold text-sky-deep"> · {formatDuration(start, end)}</span>}
            {guide && <span className={start !== "" ? "text-sky-deep" : "text-ink-muted"}>{start !== "" ? " " : ""}{guide}</span>}
          </p>
          {/* 요일 머리글 */}
          <div className="mt-3 grid grid-cols-7 text-center text-xs font-semibold">
            {WEEKDAYS.map((w, i) => (
              <span key={w} className={i === 0 ? "text-red-500" : i === 6 ? "text-sky-deep" : "text-ink-muted"}>
                {w}
              </span>
            ))}
          </div>
        </div>

        {/* 달력 (위아래로 스크롤) */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
          {months.map((m) => {
            const isAnchor = m.year === anchor.year && m.month === anchor.month;
            const firstWeekday = new Date(m.year, m.month - 1, 1).getDay();
            const days = new Date(m.year, m.month, 0).getDate();
            return (
              <section key={`${m.year}-${m.month}`} ref={isAnchor ? anchorRef : undefined} className="scroll-mt-0 pt-5">
                <h3 className="mb-2 px-1 text-base font-bold">
                  {m.year}년 {m.month}월
                </h3>
                <div className="grid grid-cols-7 gap-y-1">
                  {Array.from({ length: firstWeekday }, (_, i) => (
                    <span key={`b${i}`} aria-hidden />
                  ))}
                  {Array.from({ length: days }, (_, i) => {
                    const d = i + 1;
                    const ymd = ymdOf(m.year, m.month, d);
                    const weekday = (firstWeekday + i) % 7;
                    const isStart = ymd === start;
                    const isEnd = ymd === end;
                    const inRange = start !== "" && end !== "" && ymd > start && ymd < end;
                    const edge = isStart || isEnd;
                    // 기간 띠: 시작일은 오른쪽 절반, 종료일은 왼쪽 절반만 칠해서 이어 보이게
                    const band =
                      end !== "" && start !== end
                        ? inRange
                          ? "bg-sky-soft"
                          : isStart
                            ? "bg-gradient-to-r from-transparent from-50% to-sky-soft to-50%"
                            : isEnd
                              ? "bg-gradient-to-r from-sky-soft from-50% to-transparent to-50%"
                              : ""
                        : "";
                    const color = edge
                      ? "bg-sky-deep text-white font-bold"
                      : weekday === 0
                        ? "text-red-500"
                        : weekday === 6
                          ? "text-sky-deep"
                          : "text-ink";
                    return (
                      <div key={ymd} className={`flex h-11 items-center justify-center ${band}`}>
                        <button
                          type="button"
                          onClick={() => pick(ymd)}
                          aria-pressed={edge}
                          aria-label={`${m.year}년 ${m.month}월 ${d}일${isStart ? " 시작일" : ""}${isEnd ? " 종료일" : ""}`}
                          className={`relative flex h-11 w-11 items-center justify-center rounded-full text-[15px] ${color} ${edge ? "" : "active:bg-sky-soft"}`}
                        >
                          {d}
                          {/* 오늘 표시: 숫자 아래 작은 점 */}
                          {ymd === today && (
                            <span aria-hidden className={`absolute bottom-1.5 h-1 w-1 rounded-full ${edge ? "bg-white" : "bg-sky-brand"}`} />
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        {/* 아래 버튼 */}
        <div className="flex gap-3 border-t border-line px-5 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              setStart("");
              setEnd("");
            }}
            disabled={start === ""}
            className="h-12 rounded-2xl px-4 font-semibold text-ink-muted active:bg-sky-soft disabled:opacity-40"
          >
            다시 고르기
          </button>
          <button
            type="button"
            onClick={() => onDone(start, end)}
            disabled={start === "" || end === ""}
            className="h-12 flex-1 rounded-2xl bg-sky-deep font-bold text-white disabled:bg-line disabled:text-ink-muted"
          >
            완료
          </button>
        </div>
      </div>
    </div>
  );
}
