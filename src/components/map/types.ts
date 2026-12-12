import type { LatLng } from "@/lib/maps/config";
import type { MapPoint } from "@/lib/maps/pin";
import { distanceKm } from "@/lib/geo";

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

/** 이 거리(km)보다 다른 장소들과 멀리 떨어진 곳은 처음 화면 맞출 때 빼요 (예: 공항) */
const NEAR_KM = 10;

/**
 * 처음 화면을 맞출 때 쓸 장소만 고르기.
 * 10km 안에 이웃이 가장 많은 장소를 중심으로, 그 근처 장소들만 남겨요.
 * 서로 다 멀리 떨어져 있으면(모여 있는 곳이 없으면) 전부 그대로 써요.
 * 빠진 장소도 핀과 경로선은 지도에 그대로 그려져요.
 */
export function corePositions(positions: [number, number][]): [number, number][] {
  if (positions.length < 3) {
    // 2곳 이하면 어느 쪽을 뺄지 정할 수 없어서 전부 보이게
    return positions;
  }
  const toLatLng = ([lat, lng]: [number, number]) => ({ lat, lng });
  const near = (a: [number, number], b: [number, number]) => distanceKm(toLatLng(a), toLatLng(b)) <= NEAR_KM;
  let best: [number, number][] = [];
  for (const p of positions) {
    const group = positions.filter((q) => near(p, q));
    if (group.length > best.length) best = group;
  }
  return best.length >= 2 ? best : positions;
}
