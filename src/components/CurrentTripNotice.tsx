"use client";

import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import { getCurrentTrip, useAppData } from "@/lib/storage";

type CurrentTripNoticeProps = {
  icon: string;
  noTripDescription: string; // 여행이 없을 때 안내
  comingSoon: string; // 여행이 있을 때 안내 (예: "일정은 곧 만들어요.")
};

// 일정·준비물·가계부 탭 공용 안내 카드 (각 기능이 만들어지기 전까지 사용)
export default function CurrentTripNotice({
  icon,
  noTripDescription,
  comingSoon,
}: CurrentTripNoticeProps) {
  const data = useAppData();
  if (!data) return null;

  const trip = getCurrentTrip(data);

  if (!trip) {
    return (
      <EmptyState icon={icon} title="먼저 여행을 만들어 주세요" description={noTripDescription}>
        <Link
          href="/trips/new"
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80"
        >
          + 새 여행 만들기
        </Link>
      </EmptyState>
    );
  }

  return <EmptyState icon={icon} title={trip.title} description={comingSoon} />;
}
