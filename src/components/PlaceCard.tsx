"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Place, PlaceCategory } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import { deletePlace } from "@/lib/storage";
import { openPlaceLink } from "@/lib/maps/placeLink";
import { useLongPress } from "@/lib/useLongPress";
import { statusOnWeekday } from "@/lib/hours";
import { useScheduleHome } from "@/lib/guest";

// 카테고리별 아이콘과 색
export const CATEGORY_STYLE: Record<PlaceCategory, { icon: string; chip: string }> = {
  관광: { icon: "📍", chip: "bg-sky-soft text-sky-deep" },
  맛집: { icon: "🍜", chip: "bg-orange-50 text-orange-600" },
  카페: { icon: "☕", chip: "bg-amber-50 text-amber-700" },
  숙소: { icon: "🏨", chip: "bg-violet-50 text-violet-600" },
  쇼핑: { icon: "🛍️", chip: "bg-pink-50 text-pink-600" },
  기타: { icon: "📌", chip: "bg-slate-100 text-slate-600" },
};

type PlaceCardProps = {
  place: Place;
  number?: number; // 그날의 순서 번호 (날짜 미정이면 없음)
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
  const editHref = `${useScheduleHome()}/places/${place.id}/edit`; // 손님이면 /guest/코드/places/…

  // 탭: 수정 화면 / 길게 누르기: 메뉴
  const press = useLongPress(
    () => setMenuOpen(true),
    () => router.push(editHref),
  );

  const handleDelete = () => {
    if (window.confirm(`'${place.name}'을(를) 일정에서 삭제할까요?`)) deletePlace(place.id);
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
      {/* 카드: 윗줄 [번호] [아이콘] 이름 · 휴무 ... [⋮] [≡]
          메모가 있으면 아랫줄에 메모 글을 2줄까지 (넘치면 …, 전체는 눌러서 수정 화면에서)
          시간은 오른쪽 ⋮·≡ 버튼 위, 카드 윗변에 걸쳐서 (2026-12-16 HM 님) */}
      <button
        type="button"
        {...press}
        className={`block w-full select-none rounded-2xl pl-3 text-left transition-transform [-webkit-touch-callout:none] active:scale-[0.98] ${
          drag ? "pr-[88px]" : "pr-12"
        } ${place.memo ? "pb-3" : ""}`}
      >
        {/* 오른쪽 ⋮·≡ 버튼 자리는 메모 줄까지 비워 둬요: 메모 카드처럼 글이 버튼 앞에서 끝나게 (2026-12-16 HM 님)
            시간은 카드 윗변에 걸친 작은 칸이라 카드 높이는 그대로예요 */}
        <span className={`flex items-center gap-1.5 h-14`}>
          {number !== undefined && (
            <span
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sky-deep text-xs font-bold text-white"
              style={color ? { backgroundColor: color } : undefined}
            >
              {number}
            </span>
          )}
          {/* 항공권으로 넣은 공항(이름이 ✈️·🛬로 시작)은 카테고리 그림을 빼요: 그림이 두 개 겹치지 않게 */}
          {!/^(✈️|🛬)/u.test(place.name) && (
            <span aria-hidden className="shrink-0 text-base">
              {style.icon}
            </span>
          )}
          <span className="sr-only">{place.category}</span>
          <h3 className="min-w-0 truncate text-[15px] font-bold">{place.name}</h3>
          {status && !status.open && (
            // 그날 쉬는 날만 표시: 놓치면 안 되니 글자로 (여는 날은 아무 표시 없음)
            <span title={status.text} className="shrink-0 rounded-full bg-red-50 px-1.5 text-xs font-bold text-red-500">
              휴무<span className="sr-only"> ({status.text})</span>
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
        </span>
        {place.time && (
          // 시간: 진한 파란 칸 + 시계 그림 (2026-12-16 HM 님이 고름)
          // 카드 윗변에 걸쳐 ⋮·≡ 버튼 위로 살짝 튀어나오게: 카드 높이는 그대로, 이름 칸은 넓게. 버튼 안이라 눌러도 수정 화면으로
          <span className={`absolute -top-2.5 flex justify-center ${drag ? "right-2 w-[80px]" : "right-2 w-11"}`}>
            <span className="inline-flex h-5 items-center gap-0.5 rounded-full bg-sky-deep px-1.5 text-xs font-bold whitespace-nowrap text-white tabular-nums shadow-[0_2px_6px_rgba(24,119,192,0.3)]">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
              <span className="sr-only">시간 </span>
              {place.time}
            </span>
          </span>
        )}
        {place.memo && (
          // (버튼 안이라 p 대신 span. line-clamp가 block으로 만들어 줘요) 아이콘 자리에서 시작 (번호 칸 24px + 간격 6px만큼 들여쓰기)
          <span
            className={`-mt-2 line-clamp-2 text-[13px] leading-5 break-words whitespace-pre-line text-ink-muted ${
              number !== undefined ? "pl-[30px]" : ""
            }`}
          >
            <span className="sr-only">메모: </span>
            {place.memo}
          </span>
        )}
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
          className={`absolute top-1.5 right-2 flex h-11 w-9 touch-none items-center justify-center rounded-full select-none [-webkit-touch-callout:none] ${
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
        shifted={!!drag}
        items={[
          { label: "수정", href: editHref },
          ...(place.mapUrl
            ? [{ label: "지도 보기 ↗", onSelect: () => openPlaceLink(place.mapUrl!) }]
            : []),
          ...(onMoveDay ? [{ label: "다른 Day로 옮기기", onSelect: onMoveDay }] : []),
          { label: "삭제", danger: true, onSelect: handleDelete },
        ]}
      />
    </li>
  );
}
