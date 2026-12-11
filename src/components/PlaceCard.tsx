"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Place, PlaceCategory } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import { canEdit, deletePlace, movePlace } from "@/lib/storage";
import { useLongPress } from "@/lib/useLongPress";
import { statusOnWeekday } from "@/lib/hours";

// 카테고리별 아이콘과 색
export const CATEGORY_STYLE: Record<PlaceCategory, { icon: string; chip: string }> = {
  관광: { icon: "📍", chip: "bg-sky-soft text-sky-deep" },
  맛집: { icon: "🍜", chip: "bg-orange-50 text-orange-600" },
  카페: { icon: "☕", chip: "bg-amber-50 text-amber-700" },
  숙소: { icon: "🏨", chip: "bg-violet-50 text-violet-600" },
};

type PlaceCardProps = {
  place: Place;
  number?: number; // 그날의 순서 번호 (날짜 미정이면 없음)
  isFirst?: boolean;
  isLast?: boolean;
  color?: string; // 순서 번호 색 (지도의 Day 색과 같게)
  highlighted?: boolean; // 지도에서 핀을 눌렀을 때 잠깐 강조
  weekday?: number; // 이 장소가 있는 Day의 요일 (0=일). 날짜 미정이면 없음
};

// 일정표의 장소 카드 한 장
export default function PlaceCard({
  place,
  number,
  isFirst,
  isLast,
  color,
  highlighted,
  weekday,
}: PlaceCardProps) {
  // 그날 영업하는지 (영업시간을 알 때만)
  const status = place.hours && weekday !== undefined ? statusOnWeekday(place.hours, weekday) : null;
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const style = CATEGORY_STYLE[place.category];
  const editHref = `/schedule/places/${place.id}/edit`;
  const canMove = number !== undefined; // 날짜 미정 장소는 순서 바꾸기 없음

  // 탭: 수정 화면 / 길게 누르기: 메뉴
  const press = useLongPress(
    () => setMenuOpen(true),
    () => router.push(editHref),
  );

  const handleDelete = () => {
    if (canEdit() && window.confirm(`'${place.name}'을(를) 일정에서 삭제할까요?`)) deletePlace(place.id);
  };

  return (
    <li
      id={`place-${place.id}`}
      data-place-id={place.id}
      data-located={place.lat !== undefined && place.lng !== undefined ? "" : undefined}
      className={`relative scroll-mt-24 rounded-3xl bg-white shadow-[0_2px_12px_rgba(24,119,192,0.06)] transition-shadow ${
        highlighted ? "ring-2 ring-sky-brand" : ""
      }`}
    >
      <button
        type="button"
        {...press}
        className="flex w-full select-none gap-3 rounded-3xl p-4 pr-14 text-left transition-transform [-webkit-touch-callout:none] active:scale-[0.98]"
      >
        {number !== undefined && (
          <span
            className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sky-deep text-sm font-bold text-white"
            style={color ? { backgroundColor: color } : undefined}
          >
            {number}
          </span>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${style.chip}`}>
              {style.icon} {place.category}
            </span>
            {place.time && (
              <span className="text-sm font-semibold text-ink-muted">{place.time}</span>
            )}
            {(place.lat === undefined || place.lng === undefined) && (
              <span className="text-xs text-ink-muted/70">📍 위치 없음</span>
            )}
          </div>
          <h3 className="mt-1 text-base font-bold break-all">{place.name}</h3>
          {place.memo && (
            <p className="mt-1 line-clamp-2 text-sm whitespace-pre-line text-ink-muted">
              {place.memo}
            </p>
          )}
          {status && (
            <p
              className={`mt-1 text-sm font-semibold ${status.open ? "text-green-700" : "text-red-500"}`}
            >
              {status.open ? "🟢" : "🔴"} {status.text}
            </p>
          )}
        </div>
      </button>

      {place.mapUrl && (
        <div className={`px-4 pb-4 ${number !== undefined ? "pl-14" : ""}`}>
          <a
            href={place.mapUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center gap-1 rounded-full border border-line px-4 text-sm font-semibold text-sky-deep active:bg-sky-soft"
          >
            지도 보기 ↗
          </a>
        </div>
      )}

      <CardMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={`${place.name} 설정`}
        items={[
          { label: "수정", href: editHref },
          ...(canMove
            ? [
                { label: "↑ 위로", disabled: isFirst, onSelect: () => movePlace(place.id, -1) },
                { label: "↓ 아래로", disabled: isLast, onSelect: () => movePlace(place.id, 1) },
              ]
            : []),
          { label: "삭제", danger: true, onSelect: handleDelete },
        ]}
      />
    </li>
  );
}
