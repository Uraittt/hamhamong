"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { Trip } from "@/types/trip";
import { deleteTrip, setCurrentTrip } from "@/lib/storage";
import { formatDateRange, formatDuration, getTripStatus } from "@/lib/date";

const LONG_PRESS_MS = 500; // 이 시간 이상 누르고 있으면 "길게 누르기"
const MOVE_TOLERANCE = 10; // 손가락이 이만큼 움직이면 스크롤로 보고 취소

const badgeStyle = {
  upcoming: "bg-sky-deep text-white",
  ongoing: "bg-amber-400 text-white",
  past: "bg-line text-ink-muted",
};

// 홈 화면의 여행 카드 한 장
export default function TripCard({ trip }: { trip: Trip }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);

  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pressStart = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false); // 길게 눌렀으면 손을 뗄 때의 "탭"은 무시

  const status = getTripStatus(trip.startDate, trip.endDate);

  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
    pressStart.current = null;
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    longPressed.current = false;
    pressStart.current = { x: e.clientX, y: e.clientY };
    pressTimer.current = setTimeout(() => {
      longPressed.current = true;
      setMenuOpen(true);
    }, LONG_PRESS_MS);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    const start = pressStart.current;
    if (!start) return;
    if (
      Math.abs(e.clientX - start.x) > MOVE_TOLERANCE ||
      Math.abs(e.clientY - start.y) > MOVE_TOLERANCE
    ) {
      cancelPress();
    }
  };

  // 카드를 탭하면 → 이 여행을 "지금 보는 여행"으로 정하고 일정 탭으로
  const handleOpen = () => {
    if (longPressed.current) {
      longPressed.current = false;
      return;
    }
    setCurrentTrip(trip.id);
    router.push("/schedule");
  };

  const handleDelete = () => {
    setMenuOpen(false);
    const ok = window.confirm(
      `'${trip.title}' 여행을 삭제할까요?\n이 여행의 일정·준비물·가계부도 함께 지워져요.`,
    );
    if (ok) deleteTrip(trip.id);
  };

  return (
    <li className="relative">
      <button
        type="button"
        onClick={handleOpen}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={cancelPress}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        onContextMenu={(e) => e.preventDefault()} // 길게 누를 때 뜨는 기본 메뉴 막기
        className="block w-full select-none rounded-3xl bg-white p-5 pr-14 text-left shadow-[0_2px_12px_rgba(24,119,192,0.06)] transition-transform [-webkit-touch-callout:none] active:scale-[0.98]"
      >
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-sky-deep">{trip.city}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs font-bold ${badgeStyle[status.kind]}`}
          >
            {status.label}
          </span>
        </div>
        <h2 className="mt-1 text-lg font-bold">{trip.title}</h2>
        <p className="mt-1 text-sm text-ink-muted">
          {formatDateRange(trip.startDate, trip.endDate)} ·{" "}
          {formatDuration(trip.startDate, trip.endDate)}
        </p>
      </button>

      {/* 오른쪽 위 점 3개 버튼 */}
      <button
        type="button"
        aria-label={`${trip.title} 설정`}
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
        className="absolute top-2 right-2 flex h-11 w-11 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>

      {menuOpen && (
        <>
          {/* 메뉴 바깥을 누르면 닫히도록 화면 전체를 덮는 투명 막 */}
          <div
            className="fixed inset-0 z-40"
            aria-hidden
            onClick={() => setMenuOpen(false)}
          />
          <ul
            role="menu"
            className="absolute top-12 right-2 z-50 w-32 overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-lg"
          >
            <li role="none">
              <Link
                role="menuitem"
                href={`/trips/${trip.id}/edit`}
                // 돌아왔을 때 메뉴가 열린 채로 남지 않도록 먼저 닫음
                onClick={() => setMenuOpen(false)}
                className="flex h-11 items-center px-4 text-base active:bg-sky-soft"
              >
                수정
              </Link>
            </li>
            <li role="none">
              <button
                type="button"
                role="menuitem"
                onClick={handleDelete}
                className="flex h-11 w-full items-center px-4 text-base text-red-500 active:bg-red-50"
              >
                삭제
              </button>
            </li>
          </ul>
        </>
      )}
    </li>
  );
}
