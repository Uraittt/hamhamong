"use client";

import { useSyncExternalStore } from "react";
import type { AppData, Trip, TripInput } from "@/types/trip";

// 브라우저 저장소(localStorage)에 쓰는 이름. 구조가 크게 바뀌면 v2로 올림
const STORAGE_KEY = "hamhamong:v1";

const EMPTY_DATA: AppData = {
  version: 1,
  currentTripId: null,
  trips: [],
  places: [],
  checklist: [],
  expenses: [],
};

// 같은 내용을 매번 새로 읽지 않도록 마지막으로 읽은 값을 기억해 둠
let cachedRaw: string | null | undefined;
let cachedData: AppData = EMPTY_DATA;

function readData(): AppData {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedData;
  cachedRaw = raw;
  try {
    cachedData = raw ? { ...EMPTY_DATA, ...JSON.parse(raw) } : EMPTY_DATA;
  } catch {
    // 저장된 내용이 망가졌으면 빈 상태로 시작
    cachedData = EMPTY_DATA;
  }
  return cachedData;
}

// 저장 내용이 바뀌면 화면들에게 "다시 그려!"라고 알려주는 명단
const listeners = new Set<() => void>();

function writeData(data: AppData) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 같은 폰에서 다른 탭(창)이 바꾼 내용도 반영
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * 저장된 데이터를 화면에서 쓰는 도구.
 * 서버에서 처음 그릴 때는 아직 브라우저 저장소를 못 보니 null(불러오는 중)을 돌려줘요.
 */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, readData, () => null);
}

// 고유 번호 만들기 (일부 환경에서 randomUUID가 없을 때를 대비한 예비 방법 포함)
function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** 새 여행 저장 → 방금 만든 여행을 "지금 보는 여행"으로 */
export function createTrip(input: TripInput): Trip {
  const data = readData();
  const now = new Date().toISOString();
  const trip: Trip = { id: newId(), ...input, createdAt: now, updatedAt: now };
  writeData({ ...data, trips: [...data.trips, trip], currentTripId: trip.id });
  return trip;
}

/** 여행 정보 수정 */
export function updateTrip(id: string, input: TripInput) {
  const data = readData();
  const now = new Date().toISOString();
  writeData({
    ...data,
    trips: data.trips.map((t) =>
      t.id === id ? { ...t, ...input, updatedAt: now } : t,
    ),
  });
}

/** 여행 삭제 (그 여행의 일정·준비물·지출도 같이 삭제) */
export function deleteTrip(id: string) {
  const data = readData();
  const trips = data.trips.filter((t) => t.id !== id);
  writeData({
    ...data,
    trips,
    places: data.places.filter((p) => p.tripId !== id),
    checklist: data.checklist.filter((c) => c.tripId !== id),
    expenses: data.expenses.filter((e) => e.tripId !== id),
    currentTripId:
      data.currentTripId === id ? (trips[0]?.id ?? null) : data.currentTripId,
  });
}

/** 일정·준비물·가계부 탭에서 보여줄 여행 고르기 */
export function setCurrentTrip(id: string) {
  writeData({ ...readData(), currentTripId: id });
}

/** 지금 보는 여행 (선택된 게 없거나 지워졌으면 첫 번째 여행) */
export function getCurrentTrip(data: AppData): Trip | null {
  return (
    data.trips.find((t) => t.id === data.currentTripId) ?? data.trips[0] ?? null
  );
}
