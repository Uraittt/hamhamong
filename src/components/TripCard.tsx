"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Trip } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import { canEdit, deleteTrip, leaveTrip, requestOpenToday, setCurrentTrip, useAppData } from "@/lib/storage";
import { getTripMembers, isTripOwner, memberNames } from "@/lib/people";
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
  const data = useAppData();
  const shared = data ? getTripMembers(data, trip.id).length > 1 : false;
  // 예전 여행(만든 사람 기록 없음)은 지우기를 그대로 보여주고, 서버가 막으면 안내해요
  const owner = data ? isTripOwner(data, trip.id) || !trip.createdBy : true;

  // 탭: 이 여행을 "지금 보는 여행"으로 정하고 일정 탭으로 (여행 중이면 오늘의 Day) / 길게 누르기: 메뉴
  const press = useLongPress(
    () => setMenuOpen(true),
    () => {
      setCurrentTrip(trip.id);
      requestOpenToday(trip.id); // 여행 중이면 일정 탭이 오늘의 Day로 열려요
      router.push("/schedule");
    },
  );

  const handleDelete = () => {
    if (!canEdit()) return; // 인터넷이 끊겼으면 확인 창 대신 안내
    const ok = window.confirm(
      `'${trip.title}' 여행을 삭제할까요?\n이 여행의 일정·준비물·가계부도 함께 지워져요.`,
    );
    if (ok) deleteTrip(trip.id);
  };

  const handleLeave = () => {
    if (!canEdit()) return;
    const ok = window.confirm(
      `'${trip.title}' 여행에서 나갈까요?\n이 폰에서 여행이 사라져요. 다시 들어오려면 새 초대 링크가 필요해요.`,
    );
    if (ok) leaveTrip(trip.id);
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
        {shared && data && (
          <p className="mt-2 truncate text-sm text-ink-muted">
            <span aria-hidden>👥 </span>
            {memberNames(data, trip.id)}
          </p>
        )}
      </button>

      <CardMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={`${trip.title} 설정`}
        items={[
          { label: "함께하기", href: `/trips/${trip.id}/members` },
          { label: "수정", href: `/trips/${trip.id}/edit` },
          owner
            ? { label: "삭제", danger: true, onSelect: handleDelete }
            : { label: "여행에서 나가기", danger: true, onSelect: handleLeave },
        ]}
      />
    </li>
  );
}
