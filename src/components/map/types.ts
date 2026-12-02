import type { LatLng } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";

/** 구글·카카오 지도 부품이 똑같이 받는 값 */
export type MapViewProps = {
  points: MapPoint[]; // 지도에 찍을 장소 (Day 순 → 그날 순서대로)
  fallback: { center: LatLng; wide: boolean }; // 장소가 없을 때 보여줄 위치
  selectedId: string | null; // 이름표를 보여줄 핀
  onSelect: (id: string) => void; // 핀을 탭했을 때
};

/** Day별로 묶기 (경로선은 같은 Day끼리만 연결) */
export function groupByDay(points: MapPoint[]): MapPoint[][] {
  const groups = new Map<number, MapPoint[]>();
  for (const p of points) {
    const list = groups.get(p.day) ?? [];
    list.push(p);
    groups.set(p.day, list);
  }
  return [...groups.values()].map((list) => list.sort((a, b) => a.number - b.number));
}
