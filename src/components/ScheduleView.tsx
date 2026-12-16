"use client";

import Link from "next/link";
import { Fragment, useEffect, useRef, useState } from "react";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import OtherTripLink from "@/components/OtherTripLink";
import PageHeader from "@/components/PageHeader";
import TripWeather from "@/components/TripWeather";
import MoveDaySheet from "@/components/MoveDaySheet";
import LodgingSheet from "@/components/LodgingSheet";
import FlightSheet from "@/components/FlightSheet";
import { flightPlaces } from "@/lib/flights";
import PlaceCard from "@/components/PlaceCard";
import MemoCard from "@/components/MemoCard";
import MemoSheet from "@/components/MemoSheet";
import PlaceGap from "@/components/PlaceGap";
import TripMap, { MAP_SHRINK } from "@/components/map/TripMap";
import {
  addLodging,
  addMemo,
  addPlaceBlocks,
  getCurrentTrip,
  getDayPlaces,
  movePlaceToDay,
  setDayOrder,
  takeOpenTodayRequest,
  updateMemo,
  useAppData,
} from "@/lib/storage";
import { useDragReorder } from "@/lib/useDragReorder";
import { dayColor, hasKey, mapProviderFor } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";
import { nearestNeighborOrder } from "@/lib/geo";
import { dayWeekday, formatDateRange, formatDayDate, formatDuration, todayTripDay, tripDayCount } from "@/lib/date";
import { useScheduleScroll } from "@/lib/useScheduleScroll";
import type { Place } from "@/types/trip";

const HIGHLIGHT_MS = 2500; // 핀을 눌렀을 때 카드를 강조하는 시간
const UNDO_MS = 5000; // 거리순 정렬 후 [되돌리기]를 보여주는 시간
const MIN_FOR_SORT = 3; // 위치 있는 장소가 이만큼 있어야 [거리순] 버튼 표시 (2곳이면 바뀔 게 없음)
const MIN_FOR_TIME_SORT = 2; // 시간 넣은 장소가 이만큼 있어야 [시간순] 버튼 표시

type SortKind = "distance" | "time";
const SORT_LABEL: Record<SortKind, string> = { distance: "거리순", time: "시간순" };
type SortNotice = { day: number; kind: SortKind; previous: string[] | null }; // previous가 null이면 "이미 정렬됨"

const isMemo = (p: Place) => p.kind === "memo";

/**
 * 거리순 정렬에서 메모 다루기: 메모는 바로 앞 장소에 붙어서 같이 움직여요
 * (그날 맨 앞 메모들은 맨 앞에 그대로). 장소 순서만 정해 주면 메모를 끼워서 전체 순서를 돌려줘요
 */
function withMemos(dayList: Place[], placeOrder: string[]): string[] {
  const head: string[] = [];
  const after = new Map<string, string[]>(); // 장소 id → 그 뒤에 붙은 메모들
  let owner: string | null = null;
  for (const p of dayList) {
    if (!isMemo(p)) {
      owner = p.id;
      after.set(p.id, []);
    } else if (owner === null) head.push(p.id);
    else after.get(owner)!.push(p.id);
  }
  return [...head, ...placeOrder.flatMap((id) => [id, ...(after.get(id) ?? [])])];
}

/**
 * 시간순 순서 만들기 (2026-12-16 HM 님)
 * - 시간을 넣은 장소끼리 이른 시간부터. 시간이 같으면 지금 순서 그대로
 * - 시간 없는 장소와 메모는 바로 앞 '시간 있는 장소'에 붙어서 같이 움직여요
 *   (그날 맨 앞, 첫 시간 있는 장소보다 앞에 있던 것들은 맨 앞에 그대로)
 * 시간은 "HH:mm"(예: "09:30")이라 글자 비교만으로 시간 비교가 돼요
 */
function timeOrder(dayList: Place[]): string[] {
  const head: string[] = [];
  const groups: { time: string; ids: string[] }[] = [];
  for (const p of dayList) {
    if (!isMemo(p) && p.time) groups.push({ time: p.time, ids: [p.id] });
    else if (groups.length === 0) head.push(p.id);
    else groups[groups.length - 1].ids.push(p.id);
  }
  // Array.sort는 같은 값이면 원래 순서를 지켜요(안정 정렬)
  groups.sort((a, b) => a.time.localeCompare(b.time));
  return [...head, ...groups.flatMap((g) => g.ids)];
}

// 일정 탭 전체: 지도 + Day별 장소 목록 + 날짜 미정
export default function ScheduleView() {
  const data = useAppData();
  const trip = data ? getCurrentTrip(data) : null;
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const highlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 맨 위 고정 영역(Day 버튼 + 지도)과 스크롤 따라가기
  const stickyRef = useRef<HTMLDivElement>(null);
  const scroll = useScheduleScroll(stickyRef, trip !== null, data);
  // 붙어 있는 동안 [지도 크게]를 눌렀는지 (몇 번째로 붙었을 때 눌렀는지 기억 → 맨 위로 가면 저절로 초기화)
  const [expandedAt, setExpandedAt] = useState<number | null>(null);

  // ≡ 손잡이로 끌어서 순서 바꾸기. 고정 영역(Day 버튼·지도) 아래부터가 끌 수 있는 화면
  const drag = useDragReorder(
    (_day, ids) => setDayOrder(ids),
    () => stickyRef.current?.getBoundingClientRect().bottom ?? 0,
  );
  // [다른 Day로 옮기기] 창을 띄운 장소
  const [moveId, setMoveId] = useState<string | null>(null);
  // [🏨 숙소] 창
  const [lodgingOpen, setLodgingOpen] = useState(false);
  // [✈️ 항공권] 창
  const [flightOpen, setFlightOpen] = useState(false);
  // 메모 창: 새로 넣을 Day 또는 고칠 메모 (2026-12-14 HM 님)
  const [memoSheet, setMemoSheet] = useState<{ day: number } | { id: string } | null>(null);
  // 메모 창을 열 때 보던 자리. 아이폰은 창 안 입력 칸에 키패드가 올라오면 뒤 화면을 아래로 밀어 버려서,
  // 창을 닫은 뒤 일정이 맨 아래로 가 있던 것(2026-12-14 HM 님) → 닫을 때 이 자리로 되돌려요
  const memoScrollY = useRef(0);
  const openMemoSheet = (target: { day: number } | { id: string }) => {
    memoScrollY.current = window.scrollY;
    setMemoSheet(target);
  };
  // settle: 키패드가 내려가는 동안(약 0.3초) 화면이 또 밀릴 수 있어서 몇 번 더 되돌려요
  const closeMemoSheet = (settle = true) => {
    setMemoSheet(null);
    const y = memoScrollY.current;
    const restore = () => {
      if (Math.abs(window.scrollY - y) > 1) window.scrollTo({ top: y, behavior: "instant" });
    };
    requestAnimationFrame(restore);
    if (settle) [150, 350, 600].forEach((ms) => setTimeout(restore, ms));
  };

  // 일정 화면을 열 때 어디를 보여줄지 (2026-12-14 HM 님이 경우별로 정함)
  // - 여행 탭에서 여행 카드를 눌러 들어오면(또는 이 여행을 처음 열면): 여행 중이면 오늘의 Day, 아니면 Day 1(맨 위)
  // - 아래 탭(준비물·가계부 등)에 갔다 돌아오면: 떠나기 전 보던 자리 그대로
  // 일정 화면은 다른 탭에 가도 지워지지 않고 숨겨지기만 해요(next.config의 cacheComponents).
  // 다시 보일 때 아래 effect가 다시 도는데, 화면은 Next.js가 맨 위로 올려 놓아서 보던 자리를 직접 되돌려요.
  const openedTrip = useRef<string | null>(null);
  const savedScroll = useRef<{ tripId: string; y: number } | null>(null); // 보던 자리 (여행마다)
  const tripId = trip?.id;
  const tripStart = trip?.startDate;
  const tripEnd = trip?.endDate;
  const goToDay = scroll.goToDay;
  const releaseDayLock = scroll.releaseDayLock;
  useEffect(() => {
    if (!tripId || !tripStart || !tripEnd) return;
    const fromTripCard = takeOpenTodayRequest(tripId);
    const fresh = fromTripCard || openedTrip.current !== tripId;
    openedTrip.current = tripId;
    const saved = savedScroll.current;
    let watching = false;
    // 보이는 동안 스크롤 위치를 계속 적어 둠 (숨겨질 땐 이미 적어 둔 값이 남아요)
    // 일정 화면이 숨겨진 뒤(다른 탭이 맨 위로 올라간 때)의 스크롤은 적지 않아요
    const remember = () => {
      if (!watching || !stickyRef.current?.offsetParent) return;
      savedScroll.current = { tripId, y: window.scrollY };
    };
    window.addEventListener("scroll", remember, { passive: true });
    // 새로 열 땐 카드들이 다 그려진 뒤에, 돌아올 땐 Next.js가 화면을 맨 위로 올린 바로 뒤에
    const timer = setTimeout(() => {
      if (fresh) {
        const today = todayTripDay(tripStart, tripEnd);
        if (today !== null && today > 1) goToDay(today, false);
        else {
          releaseDayLock();
          window.scrollTo({ top: 0, behavior: "instant" });
        }
      } else if (saved?.tripId === tripId) {
        releaseDayLock();
        window.scrollTo({ top: saved.y, behavior: "instant" });
        // 폰 브라우저가 한 박자 늦게 맨 위로 올리는 경우를 대비해, 다음 그림 때도 맨 위면 한 번 더
        requestAnimationFrame(() => {
          if (window.scrollY < 2 && saved.y > 2) {
            window.scrollTo({ top: saved.y, behavior: "instant" });
          }
        });
      }
      watching = true;
      remember();
    }, fresh ? 150 : 0);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("scroll", remember);
    };
  }, [tripId, tripStart, tripEnd, goToDay, releaseDayLock]);

  // 지도에서 핀을 누르면: 이름표 표시 + 아래 목록의 그 카드로 스크롤 + 잠깐 강조
  const handlePinSelect = (id: string) => {
    setSelectedId(id);
    document.getElementById(`place-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (highlightTimer.current) clearTimeout(highlightTimer.current);
    highlightTimer.current = setTimeout(() => setSelectedId(null), HIGHLIGHT_MS);
  };

  // 거리순·시간순 정렬 + 5초 동안 [되돌리기]
  const [sortNotice, setSortNotice] = useState<SortNotice | null>(null);
  const undoTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showNotice = (notice: SortNotice) => {
    setSortNotice(notice);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    undoTimer.current = setTimeout(() => setSortNotice(null), UNDO_MS);
  };

  const handleSort = (tripId: string, day: number, kind: SortKind) => {
    if (!data) return;
    const dayList = getDayPlaces(data, tripId, day);
    const before = dayList.map((p) => p.id);
    const after =
      kind === "time"
        ? timeOrder(dayList)
        : withMemos(dayList, nearestNeighborOrder(dayList.filter((p) => !isMemo(p))));
    if (after.join() === before.join()) {
      showNotice({ day, kind, previous: null });
      return;
    }
    setDayOrder(after);
    showNotice({ day, kind, previous: before });
  };

  const handleUndo = () => {
    if (sortNotice?.previous) setDayOrder(sortNotice.previous);
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setSortNotice(null);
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

  const provider = mapProviderFor(trip);
  const dayCount = tripDayCount(trip.startDate, trip.endDate);
  // 지도·Day 버튼은 언제나 보이는 카드의 Day (2026-12-14 HM 님)
  // 맨 위에 있으면 Day 1 카드가 보이니까 Day 1, 내려가면 지도 바로 아래 카드의 Day
  // (여행 기간을 줄여서 그 Day가 없어졌으면 마지막 Day로)
  const activeDay = Math.min(scroll.stuck && scroll.day !== null ? scroll.day : 1, dayCount);
  const mapExpanded = scroll.stuck && expandedAt === scroll.stuckCount;
  const mapCollapsed = scroll.stuck && !mapExpanded;

  const handleDayPick = (day: number) => {
    scroll.goToDay(day);
  };
  const days = Array.from({ length: dayCount }, (_, i) => i + 1);
  // [다른 Day로 옮기기]: 고르면 옮기고, 옮긴 카드로 가서 잠깐 강조
  const movingPlace = moveId ? data.places.find((p) => p.id === moveId) : undefined;
  const handleMovePick = (day: number) => {
    if (!movingPlace) return;
    const id = movingPlace.id;
    setMoveId(null);
    movePlaceToDay(id, day);
    setTimeout(() => handlePinSelect(id), 50);
  };
  // 여행 기간보다 뒤 날짜에 있는 장소 = 날짜 미정
  const unscheduled = data.places
    .filter((p) => p.tripId === trip.id && p.day > dayCount)
    .sort((a, b) => a.day - b.day || a.order - b.order);

  // 지도에 찍을 장소: 날짜가 있는 장소 중 위치(좌표)가 있는 것만 (메모는 빼고, 번호도 장소끼리만)
  const points: MapPoint[] = [];
  let missingCount = 0;
  for (const day of days) {
    getDayPlaces(data, trip.id, day)
      .filter((p) => !isMemo(p))
      .forEach((p, i) => {
        if (p.lat === undefined || p.lng === undefined) {
          missingCount++;
          return;
        }
        points.push({ id: p.id, name: p.name, day, number: i + 1, lat: p.lat, lng: p.lng, color: dayColor(day) });
      });
  }
  // 고칠 메모 (창이 떠 있는 동안 다른 폰에서 지워지면 창을 닫아요)
  const editingMemo = memoSheet && "id" in memoSheet ? data.places.find((p) => p.id === memoSheet.id) : undefined;

  return (
    <>
      <PageHeader
        title={trip.title}
        subtitle={`${trip.city} · ${formatDateRange(trip.startDate, trip.endDate)} · ${formatDuration(trip.startDate, trip.endDate)}`}
        // 오른쪽 위: 여행 도시의 지금 날씨 (해외면 + 환율), 조회 날짜와 함께
        action={
          <TripWeather
            key={trip.id}
            trip={trip}
            firstPoint={points[0] ? { lat: points[0].lat, lng: points[0].lng } : null}
          />
        }
      />
      <main className="flex flex-col gap-8 px-5 pb-8">
        <OtherTripLink />

        {/* 맨 위 고정 영역: 목록을 내려도 Day 버튼과 지도가 화면 위에 붙어 있음 (지도는 작게 접힘) */}
        {scroll.stuck && (
          // 아이폰 노치(상태 표시줄) 자리 가리기
          <div
            aria-hidden
            className="fixed inset-x-0 top-0 z-30 mx-auto h-[var(--top-bar,env(safe-area-inset-top))] max-w-[480px] bg-cloud"
          />
        )}
        <div
          ref={stickyRef}
          className={`sticky top-[var(--top-bar,env(safe-area-inset-top))] z-30 -mx-5 -mt-8 bg-cloud px-5 pt-1 pb-6 ${
            scroll.stuck ? "shadow-[0_8px_12px_-10px_rgba(24,119,192,0.35)]" : ""
          }`}
        >
          <TripMap
            trip={trip}
            dayCount={dayCount}
            points={points}
            activeDay={activeDay}
            onDayPick={handleDayPick}
            selectedId={selectedId}
            focusId={scroll.stuck ? scroll.focusId : null}
            onSelect={handlePinSelect}
            collapsed={mapCollapsed}
            toggle={
              scroll.stuck
                ? {
                    expanded: mapExpanded,
                    onToggle: () => setExpandedAt(mapExpanded ? null : scroll.stuckCount),
                  }
                : undefined
            }
          />
        </div>

        {missingCount > 0 && (
          <p className="-mt-8 text-xs text-ink-muted">
            위치 정보가 없는 장소 {missingCount}곳은 지도에 안 보여요. 장소를 눌러 &lsquo;장소 검색&rsquo;으로
            다시 고르면 핀이 생겨요.
          </p>
        )}

        {/* Day 1 위: 일정 자동으로 채우기 버튼 (2026-12-13 HM 님) */}
        <div className="-mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setFlightOpen(true)}
            className="flex h-11 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink active:bg-sky-soft"
          >
            <span aria-hidden>✈️</span> 항공권
          </button>
          {hasKey(provider) && (
            <button
              type="button"
              onClick={() => setLodgingOpen(true)}
              className="flex h-11 items-center gap-1.5 rounded-full border border-line bg-white px-4 text-sm font-semibold text-ink active:bg-sky-soft"
            >
              <span aria-hidden>🏨</span> 숙소
            </button>
          )}
        </div>

        {days.map((day) => {
          const places = getDayPlaces(data, trip.id, day);
          const locatedCount = places.filter((p) => p.lat !== undefined && p.lng !== undefined).length;
          const timedCount = places.filter((p) => !isMemo(p) && p.time).length;
          return (
            <section key={day} aria-labelledby={`day-${day}`} data-day-section={day}>
              <div className="mb-3 flex min-h-11 items-center justify-between gap-2">
                <h2 id={`day-${day}`} className="flex items-center gap-2">
                  {/* 지도의 핀·경로선과 같은 색 */}
                  <span
                    aria-hidden
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: dayColor(day) }}
                  />
                  <span className="text-lg font-bold">Day {day}</span>
                  <span className="text-sm text-ink-muted">{formatDayDate(trip.startDate, day)}</span>
                </h2>
                {(timedCount >= MIN_FOR_TIME_SORT || locatedCount >= MIN_FOR_SORT) && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    {timedCount >= MIN_FOR_TIME_SORT && (
                      <button
                        type="button"
                        onClick={() => handleSort(trip.id, day, "time")}
                        aria-label={`Day ${day} 장소를 시간순으로 정렬`}
                        className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-line bg-white px-3 text-sm font-semibold text-sky-deep active:bg-sky-soft"
                      >
                        <span aria-hidden>🕐</span> 시간순
                      </button>
                    )}
                    {locatedCount >= MIN_FOR_SORT && (
                      <button
                        type="button"
                        onClick={() => handleSort(trip.id, day, "distance")}
                        aria-label={`Day ${day} 장소를 거리순으로 정렬`}
                        className="flex h-11 shrink-0 items-center gap-1 rounded-full border border-line bg-white px-3 text-sm font-semibold text-sky-deep active:bg-sky-soft"
                      >
                        <span aria-hidden>↕</span> 거리순
                      </button>
                    )}
                  </div>
                )}
              </div>
              {places.length === 0 ? (
                <p className="mb-3 text-sm text-ink-muted">아직 일정이 없어요.</p>
              ) : (
                <ol className="mb-3 flex flex-col gap-2">
                  {places.map((place, i) => {
                    // 끌기 정보 (장소·메모 똑같이)
                    const dragInfo =
                      places.length > 1
                        ? {
                            onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
                              drag.handlers.start(e, day, place.id);
                            },
                            onPointerMove: drag.handlers.move,
                            onPointerEnd: drag.handlers.end,
                            active: drag.view?.day === day,
                            dragging: drag.view?.id === place.id,
                            offset:
                              drag.view?.day !== day
                                ? 0
                                : drag.view.id === place.id
                                  ? drag.view.dy
                                  : drag.view.shiftOf(place.id),
                          }
                        : undefined;
                    if (isMemo(place)) {
                      return (
                        <MemoCard
                          key={place.id}
                          memo={place}
                          highlighted={place.id === selectedId}
                          drag={dragInfo}
                          onEdit={() => openMemoSheet({ id: place.id })}
                          onMoveDay={dayCount > 1 ? () => setMoveId(place.id) : undefined}
                        />
                      );
                    }
                    // 메모를 건너뛰고 바로 앞 장소 + 이 장소의 번호 (번호는 장소끼리만 1, 2, 3…)
                    const before = places.slice(0, i).filter((p) => !isMemo(p));
                    const prev = before[before.length - 1];
                    return (
                      <Fragment key={place.id}>
                        {/* 앞 장소에서 이 장소까지 거리 (둘 다 위치가 있을 때만, 사이에 메모가 있어도 이어서) */}
                        {prev &&
                          (drag.view?.day === day ? (
                            // 끄는 동안은 거리가 맞지 않으니 자리만 남기고 숨겨요
                            <li aria-hidden className="invisible -my-1.5 min-h-11 list-none" />
                          ) : (
                            <PlaceGap from={prev} to={place} provider={provider} color={dayColor(day)} />
                          ))}
                        <PlaceCard
                          place={place}
                          number={before.length + 1}
                          color={dayColor(day)}
                          highlighted={place.id === selectedId}
                          weekday={dayWeekday(trip.startDate, day)}
                          onMoveDay={dayCount > 1 ? () => setMoveId(place.id) : undefined}
                          drag={dragInfo}
                        />
                      </Fragment>
                    );
                  })}
                </ol>
              )}
              {/* [+ 장소 추가] [+ 메모] (메모는 11_메모카드.sql 실행 뒤에만) */}
              <div className="flex gap-2">
                <Link
                  href={`/schedule/places/new?day=${day}`}
                  className="flex h-12 flex-1 items-center justify-center rounded-2xl border-2 border-dashed border-line text-base font-semibold text-sky-deep active:bg-sky-soft"
                >
                  + 장소 추가
                </Link>
                {data.memosReady && (
                  <button
                    type="button"
                    onClick={() => openMemoSheet({ day })}
                    className="flex h-12 flex-1 items-center justify-center rounded-2xl border-2 border-dashed border-amber-200 text-base font-semibold text-amber-700 active:bg-amber-50"
                  >
                    + 메모
                  </button>
                )}
              </div>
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
            <ul className="flex flex-col gap-2">
              {unscheduled.map((place) =>
                isMemo(place) ? (
                  <MemoCard
                    key={place.id}
                    memo={place}
                    onEdit={() => openMemoSheet({ id: place.id })}
                    onMoveDay={() => setMoveId(place.id)}
                  />
                ) : (
                  <PlaceCard key={place.id} place={place} onMoveDay={() => setMoveId(place.id)} />
                ),
              )}
            </ul>
          </section>
        )}

        {/* 맨 아래 빈칸
            - 마지막 Day 카드도 지도 바로 아래까지 올라올 수 있을 만큼 (그래야 지도 핀이 따라가요)
            - 지도가 접혔을 땐 최소 접힌 만큼: 페이지가 짧아도 접힘↔펼침이 반복되지 않아요 */}
        <div
          aria-hidden
          data-schedule-spacer
          className="-mt-8"
          style={{ height: mapCollapsed ? Math.max(scroll.bottomSpace, MAP_SHRINK) : scroll.bottomSpace }}
        />
      </main>

      {movingPlace && (
        <MoveDaySheet
          trip={trip}
          place={movingPlace}
          dayCount={dayCount}
          countOf={(day) => getDayPlaces(data, trip.id, day).filter((p) => !isMemo(p)).length}
          onClose={() => setMoveId(null)}
          onPick={handleMovePick}
        />
      )}

      {memoSheet && "day" in memoSheet && (
        <MemoSheet
          title={`Day ${memoSheet.day} 메모 추가`}
          submitLabel="일정에 넣기"
          onClose={() => closeMemoSheet()}
          onSubmit={(text) => {
            const memo = addMemo(trip.id, memoSheet.day, text);
            // 새 메모로는 아래에서 따로 스크롤하니, 보던 자리는 한 번만 되돌려요
            closeMemoSheet(false);
            // 넣은 메모로 가서 잠깐 강조 (끌어서 원하는 장소 사이로 옮기면 돼요)
            if (memo) setTimeout(() => handlePinSelect(memo.id), 50);
          }}
        />
      )}

      {editingMemo && (
        <MemoSheet
          key={editingMemo.id}
          title="메모 고치기"
          initial={editingMemo.name}
          submitLabel="저장"
          onClose={() => closeMemoSheet()}
          onSubmit={(text) => {
            updateMemo(editingMemo.id, text);
            closeMemoSheet();
          }}
        />
      )}

      {flightOpen && (
        <FlightSheet
          trip={trip}
          onClose={() => setFlightOpen(false)}
          onAdd={(legs) => {
            // 가는 편: 그날 맨 앞 / 오는 편: 그날 맨 끝 (출발 공항 → 도착 공항)
            const added = addPlaceBlocks(
              trip.id,
              legs.map((l) => ({ day: l.day, where: l.where, places: flightPlaces(l.flight) })),
            );
            setFlightOpen(false);
            if (added[0]) setTimeout(() => handlePinSelect(added[0].id), 50);
          }}
        />
      )}

      {lodgingOpen && (
        <LodgingSheet
          trip={trip}
          provider={provider}
          center={trip.cityCenter ?? (points[0] ? { lat: points[0].lat, lng: points[0].lng } : undefined)}
          dayCount={dayCount}
          onClose={() => setLodgingOpen(false)}
          onAdd={(lodging, checkIn, checkOut) => {
            const added = addLodging(
              trip.id,
              { name: lodging.name, mapUrl: lodging.mapUrl, lat: lodging.lat, lng: lodging.lng, hours: lodging.hours, hoursSource: lodging.hours ? "google" : undefined },
              checkIn,
              checkOut,
            );
            setLodgingOpen(false);
            // 체크인 날 넣은 숙소로 가서 잠깐 강조
            if (added[0]) setTimeout(() => handlePinSelect(added[0].id), 50);
          }}
        />
      )}

      {/* 거리순·시간순 정렬 결과 안내 (하단 탭 바로 위, 5초 뒤 사라짐) */}
      {sortNotice && (
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom)+12px)] z-40 mx-auto max-w-[480px] px-5">
          <div
            role="status"
            className="flex min-h-12 items-center justify-between gap-3 rounded-2xl bg-ink px-4 py-2 text-sm text-white shadow-lg"
          >
            <span>
              {/* "Day 1을/Day 2를"처럼 숫자마다 조사가 달라서, 조사가 필요 없는 문장으로 */}
              {sortNotice.previous
                ? `Day ${sortNotice.day} 장소를 ${SORT_LABEL[sortNotice.kind]}으로 정렬했어요`
                : `Day ${sortNotice.day} 장소는 이미 ${SORT_LABEL[sortNotice.kind]}이에요`}
            </span>
            {sortNotice.previous && (
              <button
                type="button"
                onClick={handleUndo}
                className="h-11 shrink-0 px-2 font-bold text-sky-brand"
              >
                되돌리기
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
}
