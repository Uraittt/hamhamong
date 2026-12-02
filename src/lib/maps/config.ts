// 지도 공통 설정: 키, 어떤 지도를 쓸지, Day별 색

import type { Trip } from "@/types/trip";

export type MapProvider = "google" | "kakao";

export type LatLng = { lat: number; lng: number };

// .env.local 에 넣어 둔 키 (없으면 빈 글자)
export const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY ?? "";
export const KAKAO_MAP_KEY = process.env.NEXT_PUBLIC_KAKAO_MAP_KEY ?? "";

/**
 * 이 여행에 쓸 지도
 * - 국내 → 카카오 (나중에 "설정"에서 네이버/카카오 중 고를 수 있게 할 예정)
 * - 해외 → 구글
 */
export function mapProviderFor(trip: Pick<Trip, "isDomestic" | "country">): MapProvider {
  const domestic = trip.isDomestic ?? trip.country === "대한민국";
  return domestic ? "kakao" : "google";
}

export function hasKey(provider: MapProvider): boolean {
  return provider === "google" ? GOOGLE_MAPS_KEY !== "" : KAKAO_MAP_KEY !== "";
}

// Day 1, 2, 3 … 순서로 돌아가며 쓰는 색 (지도 위에서 잘 보이는 진한 색)
const DAY_COLORS = ["#1877C0", "#EA580C", "#16A34A", "#7C3AED", "#DB2777", "#0D9488", "#CA8A04"];

export function dayColor(day: number): string {
  return DAY_COLORS[(day - 1) % DAY_COLORS.length];
}

/** 장소가 하나도 없을 때 보여줄 기본 위치 */
export function fallbackCenter(trip: Pick<Trip, "cityCenter">, provider: MapProvider) {
  if (trip.cityCenter) return { center: trip.cityCenter, wide: false };
  // 도시 좌표가 없으면: 국내는 한반도 전체, 해외는 세계 지도
  return provider === "kakao"
    ? { center: { lat: 36.3, lng: 127.8 }, wide: true }
    : { center: { lat: 25, lng: 130 }, wide: true };
}
