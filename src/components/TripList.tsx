"use client";

import Link from "next/link";
import { useState } from "react";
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

// 띄어쓰기·대소문자 무시하고 비교 ("오사카 여행" ↔ "오사카여행")
const squash = (s: string) => s.replace(/\s/g, "").toLowerCase();

// 홈 화면: 여행 검색 + 여행 카드 목록 (없으면 안내 카드)
export default function TripList() {
  const data = useAppData();
  const [query, setQuery] = useState("");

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

  const q = squash(query);
  const shown = sortTrips(data.trips).filter((t) => q === "" || squash(t.title).includes(q));

  return (
    <div className="flex flex-col gap-4">
      {/* 여행 이름으로 찾기 */}
      <div className="relative">
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2">
          🔍
        </span>
        <input
          type="search"
          aria-label="여행 이름으로 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="여행 이름으로 검색"
          enterKeyHint="search"
          autoComplete="off"
          className="h-12 w-full appearance-none rounded-2xl border border-line bg-white pr-12 pl-11 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label="검색어 지우기"
            onClick={() => setQuery("")}
            className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-lg text-ink-muted active:bg-sky-soft"
          >
            ×
          </button>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-3xl bg-white px-6 py-8 text-center text-[15px] text-ink-muted">
          &lsquo;{query.trim()}&rsquo;이(가) 들어간 여행이 없어요.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {shown.map((trip) => (
            <TripCard key={trip.id} trip={trip} />
          ))}
        </ul>
      )}
      <Link href="/trips/new" className={newTripButtonClass}>
        + 새 여행 만들기
      </Link>
    </div>
  );
}
