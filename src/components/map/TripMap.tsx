"use client";

import { useState } from "react";
import type { Trip } from "@/types/trip";
import GoogleMapView from "@/components/map/GoogleMapView";
import KakaoMapView from "@/components/map/KakaoMapView";
import MapStatus from "@/components/map/MapStatus";
import { fallbackCenter, hasKey, mapProviderFor } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";
import { todayTripDay } from "@/lib/date";

type TripMapProps = {
  trip: Trip;
  dayCount: number;
  points: MapPoint[]; // 위치가 있는 모든 장소 (날짜 미정 제외)
  missingCount: number; // 위치가 없어서 지도에 안 보이는 장소 수
  selectedId: string | null;
  onSelect: (id: string) => void;
};

// 일정 탭 맨 위: Day 고르기 버튼 + 지도 (해외 구글 / 국내 카카오)
export default function TripMap({ trip, dayCount, points, missingCount, selectedId, onSelect }: TripMapProps) {
  // 처음 보여줄 Day: 여행 중이면 오늘의 Day, 아니면 Day 1
  const [dayFilter, setDayFilter] = useState<number>(
    () => todayTripDay(trip.startDate, trip.endDate) ?? 1,
  );
  // 여행 기간을 줄여서 고른 Day가 없어졌으면 마지막 Day로
  const activeDay = Math.min(dayFilter, dayCount);

  const provider = mapProviderFor(trip);
  const shown = points.filter((p) => p.day === activeDay);
  const fallback = fallbackCenter(trip, provider);
  const View = provider === "google" ? GoogleMapView : KakaoMapView;

  const chips = Array.from({ length: dayCount }, (_, i) => i + 1);

  return (
    <section aria-label="지도" className="flex flex-col gap-2">
      {/* Day 고르기: 옆으로 밀어서 더 볼 수 있음 */}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {chips.map((chip) => {
          const on = chip === activeDay;
          return (
            <button
              key={chip}
              type="button"
              aria-pressed={on}
              onClick={() => setDayFilter(chip)}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${
                on ? "bg-sky-deep text-white" : "border border-line bg-white text-ink-muted"
              }`}
            >
              Day {chip}
            </button>
          );
        })}
      </div>

      <div className="relative h-56 overflow-hidden rounded-3xl border border-line bg-sky-soft/50">
        {hasKey(provider) ? (
          // 여행이 바뀌면 지도를 새로 만듦 (국내↔해외로 지도 종류가 바뀔 수 있어서)
          <View
            key={`${trip.id}-${provider}`}
            points={shown}
            fallback={fallback}
            selectedId={selectedId}
            onSelect={onSelect}
          />
        ) : (
          <MapStatus tone="error" text="지도 키가 설정되지 않았어요 (.env.local)" />
        )}
        {hasKey(provider) && shown.length === 0 && (
          <MapStatus
            position="top"
            text={
              points.length === 0
                ? "장소를 검색해서 추가하면 여기에 핀이 꽂혀요"
                : `Day ${activeDay}에는 지도에 표시할 장소가 없어요`
            }
          />
        )}
      </div>

      {missingCount > 0 && (
        <p className="text-xs text-ink-muted">
          위치 정보가 없는 장소 {missingCount}곳은 지도에 안 보여요. 장소를 눌러 &lsquo;장소 검색&rsquo;으로
          다시 고르면 핀이 생겨요.
        </p>
      )}
    </section>
  );
}
