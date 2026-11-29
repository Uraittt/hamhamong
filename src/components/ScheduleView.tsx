"use client";

import Link from "next/link";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import PageHeader from "@/components/PageHeader";
import PlaceCard from "@/components/PlaceCard";
import { getCurrentTrip, getDayPlaces, useAppData } from "@/lib/storage";
import { formatDateRange, formatDayDate, formatDuration, tripDayCount } from "@/lib/date";

// 일정 탭 전체: 지도 자리 + Day별 장소 목록 + 날짜 미정
export default function ScheduleView() {
  const data = useAppData();
  const trip = data ? getCurrentTrip(data) : null;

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

          {/* 지도 자리: 다음 단계에서 실제 지도로 바뀜 */}
          <section
            aria-label="지도"
            className="flex h-36 flex-col items-center justify-center rounded-3xl border-2 border-dashed border-sky-brand/40 bg-sky-soft/50 text-center"
          >
            <span aria-hidden className="text-3xl">
              🗺️
            </span>
            <p className="mt-2 text-sm font-semibold text-sky-deep">지도는 다음 단계에서 연결돼요</p>
            <p className="mt-0.5 text-xs text-ink-muted">추가한 장소가 여기 핀으로 표시될 거예요</p>
          </section>
        </div>

        {days.map((day) => {
          const places = getDayPlaces(data, trip.id, day);
          return (
            <section key={day} aria-labelledby={`day-${day}`}>
              <h2 id={`day-${day}`} className="mb-3 flex items-baseline gap-2">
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
