// 거리 계산 도구

type Located = { id: string; lat?: number; lng?: number };

/** 두 지점 사이 직선거리 (km). 지구가 둥근 것을 반영한 공식(하버사인) */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const hasLocation = (p: Located): p is Located & { lat: number; lng: number } =>
  p.lat !== undefined && p.lng !== undefined;

/**
 * 거리순 순서 만들기 (가장 가까운 곳 먼저 가기)
 * - 위치가 있는 첫 장소에서 출발 → 남은 곳 중 지금 위치에서 가장 가까운 곳 → … 반복
 * - 위치가 없는 장소는 원래 순서대로 맨 뒤
 * 돌려주는 값: 새 순서의 id 목록
 */
export function nearestNeighborOrder(places: Located[]): string[] {
  const located = places.filter(hasLocation);
  const unlocated = places.filter((p) => !hasLocation(p));
  if (located.length === 0) return places.map((p) => p.id);

  const [start, ...rest] = located;
  const ordered = [start];
  let current = start;
  while (rest.length > 0) {
    let bestIndex = 0;
    let bestDistance = Infinity;
    rest.forEach((p, i) => {
      const d = distanceKm(current, p);
      if (d < bestDistance) {
        bestDistance = d;
        bestIndex = i;
      }
    });
    current = rest.splice(bestIndex, 1)[0];
    ordered.push(current);
  }
  return [...ordered, ...unlocated].map((p) => p.id);
}

// ── 장소 사이 거리 표시 ──────────────────────────────

const DETOUR = 1.3; // 실제 길은 직선보다 돌아가서, 직선거리에 곱하는 값 (어림값)
const WALK_KMH = 4; // 걷는 속도 (시속 km, 여행 중 천천히 걷는 기준)
export const WALK_MAX_KM = 2; // 직선거리가 이보다 멀면 걷는 시간은 안 보여줌

export type Leg = {
  km: number; // 직선거리
  walkMinutes: number | null; // 걸어서 약 몇 분 (너무 멀면 null)
};

/** 두 장소 사이 직선거리와 걷는 시간 어림값. 둘 중 하나라도 위치가 없으면 null */
export function legBetween(a: Located, b: Located): Leg | null {
  if (!hasLocation(a) || !hasLocation(b)) return null;
  const km = distanceKm(a, b);
  const walkMinutes = km > WALK_MAX_KM ? null : Math.max(1, Math.round(((km * DETOUR) / WALK_KMH) * 60));
  return { km, walkMinutes };
}

/** 거리 글자: 1km 미만은 10m 단위(350m), 10km 미만은 소수 한 자리(1.2km), 그 이상은 정수(23km) */
export function formatDistance(km: number): string {
  if (km < 1) return `${Math.max(10, Math.round((km * 1000) / 10) * 10)}m`;
  if (km < 10) return `${(Math.round(km * 10) / 10).toFixed(1)}km`;
  return `${Math.round(km)}km`;
}
