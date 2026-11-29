"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import EmptyState from "@/components/EmptyState";
import TripForm from "@/components/TripForm";
import { createTrip, updateTrip, useAppData } from "@/lib/storage";

// tripId가 없으면 "새 여행 만들기", 있으면 "여행 수정"
export default function TripEditor({ tripId }: { tripId?: string }) {
  const router = useRouter();
  const data = useAppData();

  if (!tripId) {
    return (
      <TripForm
        submitLabel="저장하기"
        onSubmit={(input) => {
          createTrip(input);
          router.push("/");
        }}
      />
    );
  }

  if (!data) return null; // 저장소 읽는 중

  const trip = data.trips.find((t) => t.id === tripId);
  if (!trip) {
    return (
      <EmptyState icon="🔍" title="여행을 찾을 수 없어요" description="이미 삭제된 여행일 수 있어요.">
        <Link
          href="/"
          className="flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white"
        >
          홈으로
        </Link>
      </EmptyState>
    );
  }

  return (
    <TripForm
      // 여행 정보가 바뀌면(수정 저장 등) 양식을 새로 그려서 최신 값으로 시작
      key={`${trip.id}-${trip.updatedAt}`}
      initial={{
        title: trip.title,
        city: trip.city,
        cityId: trip.cityId,
        country: trip.country,
        isDomestic: trip.isDomestic,
        cityCenter: trip.cityCenter,
        startDate: trip.startDate,
        endDate: trip.endDate,
      }}
      placeDays={data.places.filter((p) => p.tripId === trip.id).map((p) => p.day)}
      submitLabel="수정 완료"
      onSubmit={(input) => {
        updateTrip(trip.id, input);
        router.push("/");
      }}
    />
  );
}
