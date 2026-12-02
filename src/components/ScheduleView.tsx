"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import PageHeader from "@/components/PageHeader";
import PlaceCard from "@/components/PlaceCard";
import TripMap from "@/components/map/TripMap";
import { getCurrentTrip, getDayPlaces, useAppData } from "@/lib/storage";
import { dayColor } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";
import { formatDateRange, formatDayDate, formatDuration, tripDayCount } from "@/lib/date";

const HIGHLIGHT_MS = 2500; // 핀을 눌렀을 때 카드를 강조하는 시간

// 일정 탭 전체: 지도 + Day별 장소 목록 + 날짜 미정
export default function ScheduleView() {
  const data = useAppData();
  const trip = data ? getCurrentTrip(data) : null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 지도에서 핀을 누르면: 이름표 표시 + 아래 목록의 그 카드로 스크롤 + 잠깐 강조
  const handlePinSelect = (id: string) => {
    setSelectedId(id);
    document.getElementById(`place-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setSelectedId(null), HIGHLIGHT_MS);
  };

  if (!data || !trip) {
    return (
      <>
        <PageHeader title="일정" />
        <main className="px-5">
          <CurrentTripNotice
            icon="🗓️"
            noTripDescription="여행을 만들면 Day 1, Day 2… 날짜별 일정을 짤 수 있어요."
            comingSoon=""
          />
        </main>
      </>
    );
  }

  const dayCount = tripDayCount(trip.startDate, trip.endDate);
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);
  // 여행 기간보다 뒤 날짜에 있는 장소 = 날짜 미정
  const unscheduled = data.places
    .filter((p) => p.tripId === trip.id && p.day > dayCount)
    .sort((a, b) => a.day - b.day || a.order - b.order);

  // 지도에 찍을 장소: 날짜가 있는 장소 중 위치(좌표)가 있는 것만
  const points: MapPoint[] = [];
  let missingCount = 0;
  for (const day of days) {
    getDayPlaces(data, trip.id, day).forEach((p, i) => {
      if (p.lat === undefined || p.lng === undefined) {
        missingCount++;
        return;
      }
      points.push({ id: p.id, name: p.name, day, number: i + 1, lat: p.lat, lng: p.lng, color: dayColor(day) });
    });
  }

  return (
    <>
      <PageHeader
        title={trip.title}
        subtitle={`${trip.city} · ${formatDateRange(trip.startDate, trip.endDate)} · ${formatDuration(trip.startDate, trip.endDate)}`}
      />
      <main className="flex flex-col gap-8 px-5 pb-8">
        <div className="-mt-4 flex flex-col gap-2">
          <Link
            href="/"
            className="flex h-11 items-center self-start text-sm font-semibold text-sky-deep"
          >
            다른 여행 보기 ›
          </Link>

          <TripMap
            trip={trip}
            dayCount={dayCount}
            points={points}
            missingCount={missingCount}
            selectedId={selectedId}
            onSelect={handlePinSelect}
          />
        </div>

        {days.map((day) => {
          const places = getDayPlaces(data, trip.id, day);
          return (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="mb-3 flex items-center gap-2">
                {/* 지도의 핀·경로선과 같은 색 */}
                <span
                  aria-hidden
                  className="h-3 w-3 rounded-full"
                  style={{ backgroundColor: dayColor(day) }}
                />
                <span className="text-lg font-bold">Day {day}</span>
                <span className="text-sm text-ink-muted">{formatDayDate(trip.startDate, day)}</span>
              </h2>
              {places.length === 0 ? (
                <p className="mb-3 text-sm text-ink-muted">아직 일정이 없어요.</p>
              ) : (
                <ol className="mb-3 flex flex-col gap-3">
                  {places.map((place, i) => (
                    <PlaceCard
                      key={place.id}
                      place={place}
                      number={i + 1}
                      isFirst={i === 0}
                      isLast={i === places.length - 1}
                      color={dayColor(day)}
                      highlighted={place.id === selectedId}
                    />
                  ))}
                </ol>
              )}
              <Link
                href={`/schedule/places/new?day=${day}`}
                className="flex h-12 w-full items-center justify-center rounded-2xl border-2 border-dashed border-line text-base font-semibold text-sky-deep active:bg-sky-soft"
              >
                + 장소 추가
              </Link>
            </section>
          );
        })}

        {unscheduled.length > 0 && (
          <section aria-labelledby="day-none">
            <h2 id="day-none" className="text-lg font-bold">
              날짜 미정
            </h2>
            <p className="mt-1 mb-3 text-sm text-ink-muted">
              여행 날짜를 줄여서 옮겨진 장소예요. 지워지지 않았어요! 장소를 눌러 날짜를 다시 고를 수
              있어요.
            </p>
            <ul className="flex flex-col gap-3">
              {unscheduled.map((place) => (
                <PlaceCard key={place.id} place={place} />
              ))}
            </ul>
          </section>
        )}
      </main>
    </>
  );
}
