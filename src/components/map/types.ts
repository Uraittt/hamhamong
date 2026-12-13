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

/**
 * 일정을 내리면서 장소를 따라갈 때의 구글 확대 단계 범위 (2026-12-12 HM 님: 앞뒤가 가까우면 더, 멀면 덜 확대)
 * 앞뒤 장소가 없으면 defaultZoom. 카카오는 단계 = 20 - 구글 단계 (숫자가 클수록 멀리)
 */
export const FOCUS_ZOOM_RANGE = { minZoom: 9, maxZoom: 16, defaultZoom: 14 }; // 9 ≈ 접힌 지도 가로 80km (공항까지 보이게)
/** 핀 그림·이름표가 잘리지 않게 지도 가장자리에서 띄울 거리 (px) */
export const FOCUS_PAD = 34;
/** 구글 확대 단계 → 카카오 지도 단계 (대략 같은 넓이) */
export const kakaoLevelFor = (googleZoom: number) => 20 - googleZoom;

/** 따라갈 핀 + 같은 Day의 바로 앞·뒤 핀 (지도 배율을 앞뒤 거리에 맞추려고) */
export type FocusFrame = { center: [number, number]; neighbors: [number, number][] };

export function focusFrame(points: MapPoint[], focusId: string | null): FocusFrame | null {
  const p = focusId ? points.find((x) => x.id === focusId) : undefined;
  if (!p) return null;
  const sameDay = points.filter((x) => x.day === p.day).sort((a, b) => a.number - b.number);
  const i = sameDay.findIndex((x) => x.id === p.id);
  const neighbors = [sameDay[i - 1], sameDay[i + 1]]
    .filter((x): x is MapPoint => x !== undefined)
    .map((x): [number, number] => [x.lat, x.lng]);
  return { center: [p.lat, p.lng], neighbors };
}

/**
 * 따라갈 핀을 가운데 두고, 앞·뒤 장소까지의 "거리"가 지도 칸 가로 반쪽에 들어오는 구글 확대 단계 (2026-12-12 HM 님)
 * 가까우면 더 확대, 멀면 덜 확대. 앞뒤가 없으면 defaultZoom. minZoom~maxZoom 사이로 맞춰요
 * - 방향이 아니라 거리로 정해요: 접힌 지도는 가로로 길고 세로가 짧아서(약 333×118),
 *   위아래 방향 이웃까지 세로에 넣으려면 가까운 곳도 크게 축소돼 버려서
 *   (접힌 지도에서 바로 위·아래 이웃은 살짝 잘릴 수 있고, 펼치면 보여요)
 * - 확대 단계 z에서 1픽셀 = 156543 × cos(위도) / 2^z 미터
 */
export function zoomForFrame(
  frame: FocusFrame,
  widthPx: number,
  padPx: number,
  { minZoom, maxZoom, defaultZoom }: { minZoom: number; maxZoom: number; defaultZoom: number },
): number {
  if (frame.neighbors.length === 0) return defaultZoom;
  const [cLat, cLng] = frame.center;
  const farthestM = Math.max(...frame.neighbors.map(([lat, lng]) => distanceKm({ lat: cLat, lng: cLng }, { lat, lng }) * 1000));
  if (farthestM < 1) return maxZoom; // 같은 자리
  const halfW = Math.max(40, widthPx / 2 - padPx); // 가운데 → 가장자리 (핀·이름표 자리만큼 여백)
  const metersPerPxAtZ0 = 156543.03392 * Math.cos((cLat * Math.PI) / 180);
  const z = Math.floor(Math.log2((metersPerPxAtZ0 * halfW) / farthestM));
  return Math.max(minZoom, Math.min(maxZoom, z));
}

/** 지도 칸이 작을 때는 가장자리 여백도 작게 (접힌 지도에서 핀이 너무 몰리지 않게) */
export function fitPadding(container: HTMLElement): number {
  return Math.max(16, Math.min(40, Math.round(container.clientHeight / 5)));
}

/**
 * 처음 화면을 맞출 때 쓸 핀 위치: [✈️ 항공권]으로 넣은 공항(이름이 ✈️·🛬로 시작)은 빼요
 * (인천공항까지 넣으면 지도가 한국~일본 전체로 작아져서). 공항만 있으면 그대로 다
 * 핀과 경로선은 그대로 그려져요
 */
export function fitPositionsOf(points: MapPoint[]): [number, number][] {
  const notAirport = points.filter((p) => !/^(✈️|🛬)/u.test(p.name));
  return (notAirport.length > 0 ? notAirport : points).map((p) => [p.lat, p.lng]);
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
