"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import EmptyState from "@/components/EmptyState";
import PlaceForm from "@/components/PlaceForm";
import { addPlace, getCurrentTrip, updatePlace, useAppData } from "@/lib/storage";
import { formatDayDate, tripDayCount } from "@/lib/date";
import { mapProviderFor } from "@/lib/maps/config";
import { useScheduleHome } from "@/lib/guest";

const homeButtonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white";

// placeId가 없으면 "장소 추가", 있으면 "장소 수정"
export default function PlaceEditor({ placeId }: { placeId?: string }) {
  const router = useRouter();
  // 화면 안 버튼으로 새로 들어올 때마다 바뀌는 표시 (아래 key에 넣어 입력칸을 저장된 내용으로 새로 채움)
  // 앱이 나갔던 화면을 숨겨 두기만 해서(cacheComponents), 저장 안 하고 나간 입력이 남는 걸 막아요
  const { bfcacheId } = router;
  const searchParams = useSearchParams();
  const data = useAppData();
  const home = useScheduleHome(); // 일정 화면 주소 (손님이면 /guest/코드)

  if (!data) return null; // 저장소 읽는 중

  const place = placeId ? data.places.find((p) => p.id === placeId) : undefined;
  const trip = place
    ? data.trips.find((t) => t.id === place.tripId)
    : getCurrentTrip(data);

  // 메모 카드는 일정 화면의 메모 창에서 고쳐요 (이 화면은 장소용)
  if (place?.kind === "memo") {
    return (
      <EmptyState icon="📝" title="메모는 일정에서 고쳐요" description="일정 탭에서 메모 카드를 눌러 주세요.">
        <Link href={home} className={homeButtonClass}>
          일정으로
        </Link>
      </EmptyState>
    );
  }

  if (!trip || (placeId && !place)) {
    return (
      <EmptyState
        icon="🔍"
        title={placeId ? "장소를 찾을 수 없어요" : "먼저 여행을 만들어 주세요"}
        description={placeId ? "이미 삭제된 장소일 수 있어요." : undefined}
      >
        <Link href={placeId ? home : "/trips/new"} className={homeButtonClass}>
          {placeId ? "일정으로" : "+ 새 여행 만들기"}
        </Link>
      </EmptyState>
    );
  }

  // 날짜 고르기 목록: Day 1 ~ 마지막 날 (+ 지금 날짜 미정이면 그 칸도)
  const dayCount = tripDayCount(trip.startDate, trip.endDate);
  const dayOptions = Array.from({ length: dayCount }, (_, i) => ({
    value: i + 1,
    label: `Day ${i + 1} · ${formatDayDate(trip.startDate, i + 1)}`,
  }));
  if (place && place.day > dayCount) {
    dayOptions.push({ value: place.day, label: "날짜 미정" });
  }

  // 장소 검색: 해외는 구글, 국내는 카카오. 여행 도시(없으면 이미 넣은 장소) 근처를 먼저 찾음
  const searchProvider = mapProviderFor(trip);
  const anyPlaced = data.places.find((p) => p.tripId === trip.id && p.lat !== undefined && p.lng !== undefined);
  const searchCenter =
    trip.cityCenter ?? (anyPlaced ? { lat: anyPlaced.lat!, lng: anyPlaced.lng! } : undefined);

  if (place) {
    return (
      <PlaceForm
        // 고치는 동안 다른 사람이 같은 장소를 고쳐도 내가 입력하던 내용은 그대로 (저장하면 내 것이 남음)
        key={`${place.id}-${bfcacheId}`}
        dayOptions={dayOptions}
        searchProvider={searchProvider}
        searchCenter={searchCenter}
        initial={place}
        submitLabel="수정 완료"
        onSubmit={(input) => {
          updatePlace(place.id, input);
          router.push(home);
        }}
      />
    );
  }

  // 주소의 ?day=2 → Day 2에 추가 (이상한 값이면 Day 1)
  const askedDay = Number(searchParams.get("day"));
  const day = askedDay >= 1 && askedDay <= dayCount ? Math.floor(askedDay) : 1;

  return (
    <PlaceForm
      // 여행·날짜가 바뀌면 빈 양식으로 새로 시작 (다른 사람이 장소를 추가해도 입력 중인 내용은 그대로)
      key={`${trip.id}-${day}-${bfcacheId}`}
      dayOptions={dayOptions}
      searchProvider={searchProvider}
      searchCenter={searchCenter}
      initial={{ day }}
      submitLabel="저장하기"
      onSubmit={(input) => {
        addPlace(trip.id, input);
        router.push(home);
      }}
    />
  );
}
