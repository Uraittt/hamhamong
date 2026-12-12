"use client";

import type { ChecklistItem } from "@/types/trip";

type Props = {
  item: ChecklistItem;
  done: boolean; // 다 챙긴 준비물이면 흐리게 (편집 중에도 어떤 건지 알아보기 쉽게)
  selected: boolean; // 지울 준비물로 골랐는지
  onToggle: () => void;
};

/**
 * 목록 편집 중의 준비물 한 줄: 줄 어디를 눌러도 '지울 것'으로 고르기/빼기.
 * 챙김 체크(네모)와 헷갈리지 않게 동그라미 표시를 쓰고, 이름표·돋보기·⋮ 메뉴는 숨겨요.
 */
export default function ChecklistSelectRow({ item, done, selected, onToggle }: Props) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={selected}
        aria-label={`${item.text} 지울 것으로 ${selected ? "고름" : "안 고름"}`}
        onClick={onToggle}
        className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 bg-white py-2 pr-4 pl-4 text-left shadow-[0_2px_12px_rgba(24,119,192,0.06)] ${
          selected ? "border-red-400" : "border-transparent"
        }`}
      >
        <span
          aria-hidden
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${
            selected ? "border-red-500 bg-red-500" : "border-line bg-white"
          }`}
        >
          {selected && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5 9-10" />
            </svg>
          )}
        </span>
        <span className={`min-w-0 text-base break-all ${done ? "text-ink-muted/60" : "text-ink"}`}>{item.text}</span>
      </button>
    </li>
  );
}
