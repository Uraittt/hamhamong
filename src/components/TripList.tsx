"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import EmptyState from "@/components/EmptyState";
import TripCard from "@/components/TripCard";
import { useAppData } from "@/lib/storage";
import { todayYmd } from "@/lib/date";
import type { Trip } from "@/types/trip";

const newTripButtonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80";

// 다가오는(또는 진행 중인) 여행은 가까운 순, 다녀온 여행(끝난 날이 오늘 전)은 최근 순으로 나눠요
function splitTrips(trips: Trip[]): { active: Trip[]; past: Trip[] } {
  const today = todayYmd();
  const active = trips
    .filter((t) => t.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const past = trips
    .filter((t) => t.endDate < today)
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return { active, past };
}

// 목록 칸 제목 (예: "다녀온 여행 3")
function SectionTitle({ title, count }: { title: string; count: number }) {
  return (
    <h2 className="flex items-baseline gap-1.5 px-1 text-[15px] font-bold text-ink">
      {title}
      <span className="text-sm font-semibold text-ink-muted">{count}</span>
    </h2>
  );
}

// 띄어쓰기·대소문자 무시하고 비교 ("오사카 여행" ↔ "오사카여행")
const squash = (s: string) => s.replace(/\s/g, "").toLowerCase();

// 홈 화면: 여행 검색 + 여행 카드 목록 (없으면 안내 카드)
export default function TripList() {
  const data = useAppData();
  const [query, setQuery] = useState("");
  const jumpBarRef = useRef<HTMLDivElement>(null);
  const pastRef = useRef<HTMLElement>(null);
  // 지금 화면에 보이는 칸 (이동 버튼 중 어느 쪽을 진하게 칠할지)
  const [inPast, setInPast] = useState(false);

  // 스크롤할 때 '다녀온 여행' 제목이 이동 버튼 줄 아래까지 올라왔는지 봐요
  useEffect(() => {
    const update = () => {
      const bar = jumpBarRef.current;
      const past = pastRef.current;
      if (!bar || !past) return setInPast(false);
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      setInPast(atBottom || past.getBoundingClientRect().top <= bar.getBoundingClientRect().bottom + 8);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  });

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
  const match = (t: Trip) => q === "" || squash(t.title).includes(q);
  const { active, past } = splitTrips(data.trips);
  const shownActive = active.filter(match);
  const shownPast = past.filter(match);
  const showJump = shownActive.length > 0 && shownPast.length > 0;

  // 이동 버튼: 다가오는 여행 = 맨 위로, 다녀온 여행 = 그 칸 제목이 버튼 줄 바로 아래에 오게
  const jumpTo = (target: "active" | "past") => {
    if (target === "active") return window.scrollTo({ top: 0, behavior: "smooth" });
    const bar = jumpBarRef.current;
    const past = pastRef.current;
    if (!bar || !past) return;
    const y = window.scrollY + past.getBoundingClientRect().top - bar.getBoundingClientRect().height - 8;
    window.scrollTo({ top: y, behavior: "smooth" });
  };
  const chipClass = (on: boolean) =>
    `flex h-11 flex-1 items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold transition-colors ${
      on ? "bg-sky-deep text-white" : "bg-white text-ink-muted active:bg-sky-soft"
    }`;

  return (
    <div className="flex flex-col gap-4 pb-20">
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

      {/* 다가오는 / 다녀온 여행으로 바로 가기 (두 칸이 다 있을 때만, 내려도 위에 붙어 있어요) */}
      {showJump && (
        <div
          ref={jumpBarRef}
          className="sticky top-[var(--top-bar,env(safe-area-inset-top))] z-20 -mx-5 -my-2 bg-cloud px-5 py-2"
        >
          <div className="flex gap-2">
            <button type="button" onClick={() => jumpTo("active")} className={chipClass(!inPast)}>
              다가오는 여행 <span className="text-sm opacity-80">{shownActive.length}</span>
            </button>
            <button type="button" onClick={() => jumpTo("past")} className={chipClass(inPast)}>
              다녀온 여행 <span className="text-sm opacity-80">{shownPast.length}</span>
            </button>
          </div>
        </div>
      )}

      {shownActive.length === 0 && shownPast.length === 0 ? (
        <p className="rounded-3xl bg-white px-6 py-8 text-center text-[15px] text-ink-muted">
          &lsquo;{query.trim()}&rsquo;이(가) 들어간 여행이 없어요.
        </p>
      ) : (
        shownActive.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionTitle title="다가오는 여행" count={shownActive.length} />
            <ul className="flex flex-col gap-3">
              {shownActive.map((trip) => (
                <TripCard key={trip.id} trip={trip} />
              ))}
            </ul>
          </section>
        )
      )}

      {shownPast.length > 0 && (
        <section ref={pastRef} className="mt-4 flex flex-col gap-3">
          <SectionTitle title="다녀온 여행" count={shownPast.length} />
          <ul className="flex flex-col gap-2">
            {shownPast.map((trip) => (
              <TripCard key={trip.id} trip={trip} compact />
            ))}
          </ul>
        </section>
      )}

      {/* 새 여행 만들기: 아래 탭 바로 위 오른쪽에 떠 있는 버튼 (여행이 많아도 늘 보여요) */}
      <Link
        href="/trips/new"
        className="fixed right-[max(20px,calc((100vw-480px)/2+20px))] bottom-[calc(64px+16px+env(safe-area-inset-bottom))] z-40 flex h-14 items-center gap-1 rounded-full bg-sky-deep pr-6 pl-5 text-base font-semibold text-white shadow-[0_6px_20px_rgba(24,119,192,0.35)] active:opacity-80"
      >
        <span aria-hidden className="text-xl leading-none">+</span> 새 여행
      </Link>
    </div>
  );
}
