import type { Place } from "@/types/trip";
import type { MapProvider } from "@/lib/maps/config";
import { formatDistance, legBetween } from "@/lib/geo";
import { uberUrl } from "@/lib/uber";
import { directionsUrl, googlePlaceIdFrom, openDirections, type Spot } from "@/lib/maps/directions";

type PlaceGapProps = {
  from: Place;
  to: Place;
  provider: MapProvider;
  color: string; // 그날 Day 색 (점선 색)
};

// 일정표에서 카드와 카드 사이: "┊ 1.2km · 걸어서 약 20분 · 길찾기   🚕 우버"
// 둘 중 하나라도 위치가 없으면 아무것도 안 그림
export default function PlaceGap({ from, to, provider, color }: PlaceGapProps) {
  const leg = legBetween(from, to);
  if (!leg || from.lat === undefined || from.lng === undefined || to.lat === undefined || to.lng === undefined) {
    return null;
  }

  const distance = formatDistance(leg.km);

  // [✈️ 항공권]으로 넣은 '출발 공항 → 도착 공항' 사이는 비행 구간: 길찾기·우버 대신 "✈️ 비행"만
  if (/^✈️/u.test(from.name) && /^🛬/u.test(to.name)) {
    return (
      <li className="-my-1.5 flex min-h-11 list-none items-center gap-3 pl-[23px] text-sm text-ink-muted">
        <span aria-hidden className="h-8 border-l-2 border-dashed" style={{ borderColor: color }} />
        <span>
          <span aria-hidden>✈️</span> 비행 · {distance}
        </span>
      </li>
    );
  }
  const walk = leg.walkMinutes !== null ? `걸어서 약 ${leg.walkMinutes}분` : null;
  const walkable = leg.walkMinutes !== null;
  const start: Spot = { name: from.name, lat: from.lat, lng: from.lng, googlePlaceId: googlePlaceIdFrom(from.mapUrl) };
  const end: Spot = { name: to.name, lat: to.lat, lng: to.lng, googlePlaceId: googlePlaceIdFrom(to.mapUrl) };
  const href = directionsUrl(provider, start, end, walkable);

  return (
    <li className="-my-1.5 flex list-none items-center">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(e) => {
          // 국내는 휴대폰이면 카카오맵 앱을 먼저 열어요 (앱에서 돌아왔을 때 흰 화면이 남지 않게)
          e.preventDefault();
          openDirections(provider, start, end, walkable);
        }}
        aria-label={`${from.name}에서 ${to.name}까지 직선거리 ${distance}${walk ? `, ${walk}` : ""}. 길찾기 열기`}
        className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-2xl pl-[23px] text-sm text-ink-muted active:bg-sky-soft"
      >
        {/* 순서 번호 동그라미 아래로 이어지는 점선 */}
        <span aria-hidden className="h-8 border-l-2 border-dashed" style={{ borderColor: color }} />
        <span>
          <span className="font-semibold text-ink">{distance}</span>
          {walk && <span> · {walk}</span>}
          <span className="font-semibold text-sky-deep"> · 길찾기 ›</span>
        </span>
      </a>
      {/* 우버: 앞 장소 → 이 장소 (길찾기와 같은 구간) */}
      <a
        href={uberUrl(start, end)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`우버로 ${from.name}에서 ${to.name}까지 가기`}
        className="flex min-h-11 shrink-0 items-center rounded-2xl px-3 text-sm font-semibold text-ink active:bg-sky-soft"
      >
        <span aria-hidden>🚕</span>&nbsp;우버
      </a>
    </li>
  );
}
