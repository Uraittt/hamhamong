import type { Place } from "@/types/trip";
import type { MapProvider } from "@/lib/maps/config";
import { formatDistance, legBetween } from "@/lib/geo";
import { directionsUrl } from "@/lib/maps/directions";

type PlaceGapProps = {
  from: Place;
  to: Place;
  provider: MapProvider;
  color: string; // 그날 Day 색 (점선 색)
};

// 일정표에서 카드와 카드 사이: "┊ 1.2km · 걸어서 약 20분 · 길찾기"
// 둘 중 하나라도 위치가 없으면 아무것도 안 그림
export default function PlaceGap({ from, to, provider, color }: PlaceGapProps) {
  const leg = legBetween(from, to);
  if (!leg || from.lat === undefined || from.lng === undefined || to.lat === undefined || to.lng === undefined) {
    return null;
  }

  const distance = formatDistance(leg.km);
  const walk = leg.walkMinutes !== null ? `걸어서 약 ${leg.walkMinutes}분` : null;
  const href = directionsUrl(
    provider,
    { name: from.name, lat: from.lat, lng: from.lng },
    { name: to.name, lat: to.lat, lng: to.lng },
    leg.walkMinutes !== null,
  );

  return (
    <li className="-my-1.5 list-none">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${from.name}에서 ${to.name}까지 직선거리 ${distance}${walk ? `, ${walk}` : ""}. 길찾기 열기`}
        className="flex min-h-11 items-center gap-3 rounded-2xl pl-[29px] text-sm text-ink-muted active:bg-sky-soft"
      >
        {/* 순서 번호 동그라미 아래로 이어지는 점선 */}
        <span aria-hidden className="h-8 border-l-2 border-dashed" style={{ borderColor: color }} />
        <span>
          <span className="font-semibold text-ink">{distance}</span>
          {walk && <span> · {walk}</span>}
          <span className="font-semibold text-sky-deep"> · 길찾기 ›</span>
        </span>
      </a>
    </li>
  );
}
