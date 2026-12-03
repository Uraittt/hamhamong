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
