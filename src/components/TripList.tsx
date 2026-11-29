"use client";

import Link from "next/link";
import EmptyState from "@/components/EmptyState";
import TripCard from "@/components/TripCard";
import { useAppData } from "@/lib/storage";
import { todayYmd } from "@/lib/date";
import type { Trip } from "@/types/trip";

const newTripButtonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80";

// 다가오는(또는 진행 중인) 여행은 가까운 순으로 위에, 다녀온 여행은 최근 순으로 아래에
function sortTrips(trips: Trip[]): Trip[] {
  const today = todayYmd();
  const active = trips
    .filter((t) => t.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = trips
    .filter((t) => t.endDate < today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return [...active, ...past];
}

// 홈 화면: 여행 카드 목록 (없으면 안내 카드)
export default function TripList() {
  const data = useAppData();

  // 브라우저 저장소를 읽기 전 아주 잠깐은 아무것도 안 보여줌 (깜빡임 방지)
  if (!data) return null;

  if (data.trips.length === 0) {
    return (
      <EmptyState
        icon="✈️"
        title="아직 여행이 없어요"
        description="첫 여행을 만들고 함께 일정을 채워 보세요."
      >
        <Link href="/trips/new" className={newTripButtonClass}>
          + 새 여행 만들기
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {sortTrips(data.trips).map((trip) => (
          <TripCard key={trip.id} trip={trip} />
        ))}
      </ul>
      <Link href="/trips/new" className={newTripButtonClass}>
        + 새 여행 만들기
      </Link>
    </div>
  );
}
