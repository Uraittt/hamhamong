"use client";

import type { Trip } from "@/types/trip";
import GoogleMapView from "@/components/map/GoogleMapView";
import KakaoMapView from "@/components/map/KakaoMapView";
import MapStatus from "@/components/map/MapStatus";
import { fallbackCenter, hasKey, mapProviderFor } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";

type TripMapProps = {
  trip: Trip;
  dayCount: number;
  points: MapPoint[]; // 위치가 있는 모든 장소 (날짜 미정 제외)
  activeDay: number; // 지금 고른 Day (버튼 강조 + 지도에 이 Day 핀만)
  onDayPick: (day: number) => void; // Day 버튼을 눌렀을 때
  selectedId: string | null; // 핀을 눌러서 이름표를 보여줄 장소
  focusId: string | null; // 목록에서 지금 보고 있는 장소 (지도가 따라감)
  onSelect: (id: string) => void;
  collapsed: boolean; // 지도를 작게 접었는지
  toggle?: { expanded: boolean; onToggle: () => void }; // 있으면 지도 안쪽 아래에 [지도 펼치기/접기] 버튼 표시
};

const MAP_HEIGHT = 224; // 원래 지도 높이 (px)
export const MAP_COLLAPSED_HEIGHT = 120; // 접었을 때 (약 절반)
export const MAP_SHRINK = MAP_HEIGHT - MAP_COLLAPSED_HEIGHT; // 접으면 줄어드는 높이

// 일정 탭 맨 위: Day 고르기 버튼 + 지도 (해외 구글 / 국내 카카오)
export default function TripMap({
  trip,
  dayCount,
  points,
  activeDay,
  onDayPick,
  selectedId,
  focusId,
  onSelect,
  collapsed,
  toggle,
}: TripMapProps) {
  const provider = mapProviderFor(trip);
  const shown = points.filter((p) => p.day === activeDay);
  const fallback = fallbackCenter(trip, provider);
  const View = provider === "google" ? GoogleMapView : KakaoMapView;

  const chips = Array.from({ length: dayCount }, (_, i) => i + 1);
  // 따라가는 장소는 이름표도 보여줌 (핀을 누른 장소가 있으면 그쪽이 먼저)
  const labelId = selectedId ?? focusId;

  return (
    <section aria-label="지도" className="flex flex-col gap-2">
      {/* Day 고르기: 옆으로 밀어서 더 볼 수 있음 */}
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none]">
        {chips.map((chip) => {
          const on = chip === activeDay;
          return (
            <button
              key={chip}
              type="button"
              aria-pressed={on}
              onClick={() => onDayPick(chip)}
              className={`h-9 shrink-0 rounded-full px-4 text-sm font-semibold transition-colors ${
                on ? "bg-sky-deep text-white" : "border border-line bg-white text-ink-muted"
              }`}
            >
              Day {chip}
            </button>
          );
        })}
      </div>

      <div className="relative">
        <div
          data-map-box
          className="relative overflow-hidden rounded-3xl border border-line bg-sky-soft/50 transition-[height] duration-200"
          style={{ height: collapsed ? MAP_COLLAPSED_HEIGHT : MAP_HEIGHT }}
        >
          {hasKey(provider) ? (
            // 여행이 바뀌면 지도를 새로 만듦 (국내↔해외로 지도 종류가 바뀔 수 있어서)
            <View
              key={`${trip.id}-${provider}`}
              points={shown}
              fallback={fallback}
              selectedId={labelId}
              focusId={focusId}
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
        {toggle && (
          // 지도 아래 가운데, 지도 테두리에 반쯤 걸친 손잡이 (엄지가 닿기 쉬운 곳)
          // 지도 안쪽 깊이 두면 가운데로 따라온 핀 이름표를 가려서 테두리에 걸침
          <button
            type="button"
            onClick={toggle.onToggle}
            aria-expanded={toggle.expanded}
            aria-label={toggle.expanded ? "지도 작게 접기" : "지도 크게 펼치기"}
            className="absolute bottom-0 left-1/2 z-10 flex h-11 -translate-x-1/2 translate-y-1/2 items-center px-2"
          >
            <span className="flex h-8 items-center gap-1 rounded-full bg-white/95 px-3 text-sm font-semibold text-sky-deep shadow-[0_2px_8px_rgba(0,0,0,0.18)]">
              {toggle.expanded ? "지도 접기" : "지도 펼치기"}
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                className={`transition-transform ${toggle.expanded ? "rotate-180" : ""}`}
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </button>
        )}
      </div>
    </section>
  );
}
