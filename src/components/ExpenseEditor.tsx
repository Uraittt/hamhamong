"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import EmptyState from "@/components/EmptyState";
import ExpenseForm from "@/components/ExpenseForm";
import { addExpense, getCurrentTrip, updateExpense, useAppData } from "@/lib/storage";
import { formatDayDate, todayTripDay, tripDayCount } from "@/lib/date";
import { getTripMembers, personLabel } from "@/lib/people";
import type { AppData, Expense, Trip } from "@/types/trip";

const buttonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white";

/** 날짜 고르기 목록: 여행 전 / Day 1 … (+ 지금 날짜 미정이면 그 칸) */
function dayOptions(trip: Trip, currentDay?: number) {
  const count = tripDayCount(trip.startDate, trip.endDate);
  const options = [
    { value: 0, label: "여행 전 (예약·준비)" },
    ...Array.from({ length: count }, (_, i) => ({
      value: i + 1,
      label: `Day ${i + 1} · ${formatDayDate(trip.startDate, i + 1)}`,
    })),
  ];
  if (currentDay !== undefined && currentDay > count) options.push({ value: currentDay, label: "날짜 미정" });
  return options;
}

/** 낸 사람·누구 몫에 나올 사람: 지금 멤버(나 먼저) + 고치는 지출에만 있는 사람(나간 멤버 등) */
function personOptions(data: AppData, tripId: string, expense?: Expense) {
  const keys = getTripMembers(data, tripId).map((m) => m.userId);
  if (expense) for (const k of [expense.paidBy, ...expense.splitAmong]) if (!keys.includes(k)) keys.push(k);
  return keys.map((key) => ({ key, label: personLabel(data, tripId, key) }));
}

// expenseId가 없으면 "지출 추가", 있으면 "지출 수정"
export default function ExpenseEditor({ expenseId }: { expenseId?: string }) {
  const router = useRouter();
  // 화면 안 버튼으로 새로 들어올 때마다 바뀌는 표시 (아래 key에 넣어 입력칸을 저장된 내용으로 새로 채움)
  // 앱이 나갔던 화면을 숨겨 두기만 해서(cacheComponents), 저장 안 하고 나간 입력이 남는 걸 막아요
  const { bfcacheId } = router;
  const searchParams = useSearchParams();
  const data = useAppData();
  if (!data) return null;

  const expense = expenseId ? data.expenses.find((e) => e.id === expenseId) : undefined;
  const trip = expense ? data.trips.find((t) => t.id === expense.tripId) : getCurrentTrip(data);

  if (!trip || (expenseId && !expense)) {
    return (
      <EmptyState
        icon="🔍"
        title={expenseId ? "지출을 찾을 수 없어요" : "먼저 여행을 만들어 주세요"}
        description={expenseId ? "이미 삭제된 지출일 수 있어요." : undefined}
      >
        <Link href={expenseId ? "/budget" : "/trips/new"} className={buttonClass}>
          {expenseId ? "가계부로" : "+ 새 여행 만들기"}
        </Link>
      </EmptyState>
    );
  }

  if (expense) {
    return (
      <ExpenseForm
        // 고치는 동안 다른 사람이 같은 지출을 고쳐도 내가 입력하던 내용은 그대로
        key={`${expense.id}-${bfcacheId}`}
        trip={trip}
        dayOptions={dayOptions(trip, expense.day)}
        initial={expense}
        people={personOptions(data, trip.id, expense)}
        me={data.me}
        alone={getTripMembers(data, trip.id).length <= 1}
        submitLabel="수정 완료"
        onSubmit={(input) => {
          updateExpense(expense.id, input);
          router.push("/budget");
        }}
      />
    );
  }

  // 주소의 ?day=2 → Day 2 / 없으면 여행 중엔 오늘의 Day, 아니면 Day 1
  const count = tripDayCount(trip.startDate, trip.endDate);
  const asked = searchParams.get("day");
  const askedDay = asked === null ? NaN : Number(asked);
  const day =
    Number.isInteger(askedDay) && askedDay >= 0 && askedDay <= count
      ? askedDay
      : (todayTripDay(trip.startDate, trip.endDate) ?? 1);

  return (
    <ExpenseForm
      // 여행·날짜가 바뀌면 빈 양식으로 새로 시작 (다른 사람이 지출을 추가해도 입력 중인 내용은 그대로)
      key={`${trip.id}-${day}-${bfcacheId}`}
      trip={trip}
      dayOptions={dayOptions(trip)}
      initial={{ day }}
      people={personOptions(data, trip.id)}
      me={data.me}
      alone={getTripMembers(data, trip.id).length <= 1}
      submitLabel="저장하기"
      onSubmit={(input) => {
        addExpense(trip.id, input);
        router.push("/budget");
      }}
    />
  );
}
