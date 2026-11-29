"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Trip } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import { deleteTrip, setCurrentTrip } from "@/lib/storage";
import { useLongPress } from "@/lib/useLongPress";
import { formatDateRange, formatDuration, getTripStatus } from "@/lib/date";

const badgeStyle = {
  upcoming: "bg-sky-deep text-white",
  ongoing: "bg-amber-400 text-white",
  past: "bg-line text-ink-muted",
};

// 홈 화면의 여행 카드 한 장
export default function TripCard({ trip }: { trip: Trip }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const status = getTripStatus(trip.startDate, trip.endDate);

  // 탭: 이 여행을 "지금 보는 여행"으로 정하고 일정 탭으로 / 길게 누르기: 메뉴
  const press = useLongPress(
    () => setMenuOpen(true),
    () => {
      setCurrentTrip(trip.id);
      router.push("/schedule");
    },
  );

  const handleDelete = () => {
    const ok = window.confirm(
      `'${trip.title}' 여행을 삭제할까요?\n이 여행의 일정·준비물·가계부도 함께 지워져요.`,
    );
    if (ok) deleteTrip(trip.id);
  };

  return (
    <li className="relative">
      <button
        type="button"
        {...press}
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

      <CardMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={`${trip.title} 설정`}
        items={[
          { label: "수정", href: `/trips/${trip.id}/edit` },
          { label: "삭제", danger: true, onSelect: handleDelete },
        ]}
      />
    </li>
  );
}
