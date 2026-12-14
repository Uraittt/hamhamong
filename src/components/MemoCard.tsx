"use client";

import { useState } from "react";
import type { Place } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import type { PlaceDrag } from "@/components/PlaceCard";
import { deletePlace } from "@/lib/storage";
import { useLongPress } from "@/lib/useLongPress";

type MemoCardProps = {
  memo: Place; // kind가 "memo"인 줄 (글은 name에)
  highlighted?: boolean; // 방금 넣거나 옮겼을 때 잠깐 강조
  drag?: PlaceDrag; // ≡ 손잡이로 끌어서 장소 사이로 옮기기
  onEdit: () => void; // 탭 → 메모 고치기 창
  onMoveDay?: () => void; // 메뉴 [다른 Day로 옮기기]
};

// 일정표의 메모 카드 한 장 (2026-12-14 HM 님: 여행 중간중간 챙길 것)
// 장소 카드와 같은 목록에 섞여 있지만 번호·지도 핀·거리는 없어요
export default function MemoCard({ memo, highlighted, drag, onEdit, onMoveDay }: MemoCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  // 탭: 고치기 / 길게 누르기: 메뉴 (장소 카드와 같게)
  const press = useLongPress(() => setMenuOpen(true), onEdit);

  const handleDelete = () => {
    if (window.confirm("이 메모를 일정에서 삭제할까요?")) deletePlace(memo.id);
  };

  return (
    <li
      id={`place-${memo.id}`}
      data-place-id={memo.id}
      data-memo=""
      className={`relative scroll-mt-24 rounded-2xl border border-amber-200 bg-amber-50 ${
        drag?.dragging
          ? "z-[35] shadow-[0_12px_28px_rgba(24,119,192,0.28)] ring-2 ring-sky-brand"
          : highlighted
            ? "ring-2 ring-sky-brand"
            : ""
      } ${drag?.active && !drag.dragging ? "transition-transform duration-150" : "transition-shadow"}`}
      style={drag?.active ? { transform: `translateY(${drag.offset}px)${drag.dragging ? " scale(1.02)" : ""}` } : undefined}
    >
      <button
        type="button"
        {...press}
        className={`flex min-h-14 w-full select-none items-start gap-2 rounded-2xl py-[15px] pl-3 text-left transition-transform [-webkit-touch-callout:none] active:scale-[0.98] ${
          drag ? "pr-[88px]" : "pr-12"
        }`}
      >
        <span aria-hidden className="shrink-0 text-base leading-6">
          📝
        </span>
        <span className="sr-only">메모:</span>
        {/* 줄바꿈은 그대로, 길면 3줄까지 (전체는 눌러서 보기) */}
        <p className="line-clamp-3 min-w-0 text-[15px] leading-6 break-words whitespace-pre-line text-amber-900">
          {memo.name}
        </p>
      </button>

      {drag && (
        // 끌기 손잡이 (장소 카드와 같은 자리·모양)
        <button
          type="button"
          aria-label="메모 끌어서 순서 바꾸기"
          onPointerDown={drag.onPointerDown}
          onPointerMove={drag.onPointerMove}
          onPointerUp={drag.onPointerEnd}
          onPointerCancel={drag.onPointerEnd}
          onContextMenu={(e) => e.preventDefault()}
          className={`absolute top-1.5 right-2 flex h-11 w-9 touch-none items-center justify-center rounded-full select-none [-webkit-touch-callout:none] ${
            drag.dragging ? "cursor-grabbing bg-sky-soft text-sky-deep" : "cursor-grab text-amber-700/60 active:bg-amber-100"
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
        label="메모 설정"
        shifted={!!drag}
        items={[
          { label: "수정", onSelect: onEdit },
          ...(onMoveDay ? [{ label: "다른 Day로 옮기기", onSelect: onMoveDay }] : []),
          { label: "삭제", danger: true, onSelect: handleDelete },
        ]}
      />
    </li>
  );
}
