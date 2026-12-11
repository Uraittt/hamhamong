import type { LatLng } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";

/** 구글·카카오 지도 부품이 똑같이 받는 값 */
export type MapViewProps = {
  points: MapPoint[]; // 지도에 찍을 장소 (Day 순 → 그날 순서대로)
  fallback: { center: LatLng; wide: boolean }; // 장소가 없을 때 보여줄 위치
  selectedId: string | null; // 이름표를 보여줄 핀
  focusId: string | null; // 지도 가운데로 따라갈 핀 (목록에서 지금 보고 있는 장소). 없으면 모든 핀이 보이게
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

/** 따라갈 핀의 위치 (없거나 위치를 모르면 null) */
export function focusPosition(points: MapPoint[], focusId: string | null): [number, number] | null {
  const p = focusId ? points.find((x) => x.id === focusId) : undefined;
  return p ? [p.lat, p.lng] : null;
}

/** 지도 칸이 작을 때는 가장자리 여백도 작게 (접힌 지도에서 핀이 너무 몰리지 않게) */
export function fitPadding(container: HTMLElement): number {
  return Math.max(16, Math.min(40, Math.round(container.clientHeight / 5)));
}
