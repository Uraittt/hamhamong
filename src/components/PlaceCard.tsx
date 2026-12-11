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
  drag?: PlaceDrag; // ≡ 손잡이로 끌어서 순서 바꾸기 (그날 장소가 2곳 이상일 때)
  onMoveDay?: () => void; // 메뉴 [다른 Day로 옮기기]
};

export type PlaceDrag = {
  onPointerDown: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerMove: (e: React.PointerEvent<HTMLElement>) => void;
  onPointerEnd: (e: React.PointerEvent<HTMLElement>) => void;
  active: boolean; // 그날 목록에서 누군가 끌고 있는 중
  dragging: boolean; // 이 카드를 끌고 있는 중
  offset: number; // 원래 자리에서 움직일 거리(px)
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
  drag,
  onMoveDay,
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
      className={`relative scroll-mt-24 rounded-2xl bg-white ${
        drag?.dragging
          ? "z-[35] shadow-[0_12px_28px_rgba(24,119,192,0.28)] ring-2 ring-sky-brand"
          : `shadow-[0_2px_12px_rgba(24,119,192,0.06)] ${highlighted ? "ring-2 ring-sky-brand" : ""}`
      } ${drag?.active && !drag.dragging ? "transition-transform duration-150" : "transition-shadow"}`}
      style={drag?.active ? { transform: `translateY(${drag.offset}px)${drag.dragging ? " scale(1.02)" : ""}` } : undefined}
    >
      {/* 한 줄 카드: [번호] [아이콘] 이름 · 영업 점 · 메모 표시 ... 시간 [≡] [⋮] */}
      <button
        type="button"
        {...press}
        className={`flex h-14 w-full select-none items-center gap-1.5 rounded-2xl pl-3 text-left transition-transform [-webkit-touch-callout:none] active:scale-[0.98] ${
          drag ? "pr-[88px]" : "pr-12"
        }`}
      >
        {number !== undefined && (
          <span
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-deep text-xs font-bold text-white"
            style={color ? { backgroundColor: color } : undefined}
          >
            {number}
          </span>
        )}
        <span aria-hidden className="shrink-0 text-base">
          {style.icon}
        </span>
        <span className="sr-only">{place.category}</span>
        <h3 className="min-w-0 truncate text-[15px] font-bold">{place.name}</h3>
        {status &&
          (status.open ? (
            // 그날 영업: 초록 점 (시간은 수정 화면에서)
            <span title={status.text} className="h-2 w-2 shrink-0 rounded-full bg-green-600">
              <span className="sr-only">{status.text}</span>
            </span>
          ) : (
            // 그날 쉬는 날: 놓치면 안 되니 글자로
            <span title={status.text} className="shrink-0 rounded-full bg-red-50 px-1.5 text-xs font-bold text-red-500">
              휴무<span className="sr-only"> ({status.text})</span>
            </span>
          ))}
        {place.memo && (
          <span title={place.memo} className="shrink-0 text-xs text-ink-muted/70">
            <span aria-hidden>📝</span>
            <span className="sr-only">메모: {place.memo}</span>
          </span>
        )}
        {(place.lat === undefined || place.lng === undefined) && (
          // 위치 없음: 줄 그은 핀 (지도에 안 보임)
          <span title="위치 없음" className="shrink-0 text-ink-muted/50">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M12 21s-6-5.3-6-11a6 6 0 0 1 9.5-4.9M18 10c0 2.4-1 4.6-2.3 6.5M3 3l18 18" />
            </svg>
            <span className="sr-only">위치 없음</span>
          </span>
        )}
        <span className="ml-auto shrink-0 pl-1 text-sm font-semibold text-ink-muted">{place.time ?? ""}</span>
      </button>

      {drag && (
        // 끌기 손잡이: 여기를 누른 채 움직이면 화면 대신 카드가 움직여요 (touch-none)
        <button
          type="button"
          aria-label={`${place.name} 끌어서 순서 바꾸기`}
          onPointerDown={drag.onPointerDown}
          onPointerMove={drag.onPointerMove}
          onPointerUp={drag.onPointerEnd}
          onPointerCancel={drag.onPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          className={`absolute top-1.5 right-12 flex h-11 w-9 touch-none items-center justify-center rounded-full select-none [-webkit-touch-callout:none] ${
            drag.dragging ? "cursor-grabbing bg-sky-soft text-sky-deep" : "cursor-grab text-ink-muted/70 active:bg-sky-soft"
          }`}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden>
            <path d="M5 8h14M5 12h14M5 16h14" />
          </svg>
        </button>
      )}

      <CardMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={`${place.name} 설정`}
        items={[
          { label: "수정", href: editHref },
          ...(place.mapUrl
            ? [{ label: "지도 보기 ↗", onSelect: () => window.open(place.mapUrl, "_blank", "noopener,noreferrer") }]
            : []),
          ...(canMove
            ? [
                { label: "↑ 위로", disabled: isFirst, onSelect: () => movePlace(place.id, -1) },
                { label: "↓ 아래로", disabled: isLast, onSelect: () => movePlace(place.id, 1) },
              ]
            : []),
          ...(onMoveDay ? [{ label: "다른 Day로 옮기기", onSelect: onMoveDay }] : []),
          { label: "삭제", danger: true, onSelect: handleDelete },
        ]}
      />
    </li>
  );
}
