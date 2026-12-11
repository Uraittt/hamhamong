"use client";

import { useState } from "react";
import type { ChecklistItem } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import { coupangSearchUrl, openCoupangSearch, shoppingKeyword } from "@/lib/shopping";
import { deleteChecklistItem, renameChecklistItem, toggleChecklistItem } from "@/lib/storage";
import { useLongPress } from "@/lib/useLongPress";

type Props = {
  item: ChecklistItem;
  // 체크 칸 표시 (담당이 '모두'면 내 체크). 없으면 준비물 체크
  checked?: boolean;
  // 다 챙겨서 흐리게·줄 긋기 ('모두'는 멤버 전원이 챙겼을 때). 없으면 checked와 같아요
  done?: boolean;
  // 함께하는 사람이 있을 때만: 담당자 이름("나"/"하영", 안 정했으면 null)과 고르기 창 열기
  // spoken = 화면 읽기용 설명 (예: "모두, 2명 중 1명 챙김")
  assignee?: { label: string | null; spoken?: string; onOpen: () => void };
};

// 준비물 한 줄: 누르면 챙김 표시, 담당자 이름표, ⋮/길게 누르기로 수정·삭제
export default function ChecklistItemRow({ item, checked = item.checked, done = checked, assignee }: Props) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(item.text);

  const press = useLongPress(
    () => setMenuOpen(true),
    () => toggleChecklistItem(item.id),
  );

  const finishEdit = () => {
    const text = draft.trim();
    if (text !== "" && text !== item.text) renameChecklistItem(item.id, text);
    setDraft(text === "" ? item.text : text);
    setEditing(false);
  };

  const cancelEdit = () => {
    setDraft(item.text);
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="flex items-center gap-2 rounded-2xl bg-white p-2 pl-3 shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
        <input
          autoFocus
          aria-label="준비물 이름 수정"
          value={draft}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              finishEdit();
            }
            if (e.key === "Escape") cancelEdit();
          }}
          onBlur={finishEdit}
          enterKeyHint="done"
          className="h-11 min-w-0 flex-1 rounded-xl border border-sky-brand px-3 text-base outline-none ring-2 ring-sky-soft"
        />
        <button
          type="button"
          // 칸이 먼저 포커스를 잃어 저장되지 않도록
          onMouseDown={(e) => e.preventDefault()}
          onClick={cancelEdit}
          className="h-11 shrink-0 px-3 text-sm font-semibold text-ink-muted"
        >
          취소
        </button>
      </li>
    );
  }

  // 아직 안 챙겼고 살 수 있는 물건이면 [돋보기↗] 버튼 (쿠팡 검색)
  const keyword = checked ? null : shoppingKeyword(item.text);

  // 오른쪽 버튼들 자리만큼 글자 칸을 비워 둬요: ⋮(56) + 돋보기(44) + 이름표(64)
  // 이름표는 돋보기가 없는 줄에서도 같은 세로줄에 맞춰요
  const padRight = assignee ? "pr-40" : keyword ? "pr-24" : "pr-14";

  return (
    <li className="relative rounded-2xl bg-white shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        {...press}
        className={`flex min-h-14 w-full select-none items-center gap-3 rounded-2xl py-2 pl-4 text-left [-webkit-touch-callout:none] ${padRight}`}
      >
        <span
          aria-hidden
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors ${
            checked ? "border-sky-deep bg-sky-deep" : "border-line bg-white"
          }`}
        >
          {checked && (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12 5 5 9-10" />
            </svg>
          )}
        </span>
        <span
          className={`min-w-0 text-base break-all ${done ? "text-ink-muted/60 line-through" : "text-ink"}`}
        >
          {item.text}
        </span>
      </button>

      {keyword && (
        // 앱 안에 담는 장바구니처럼 보이지 않게: 돋보기(검색) + 작은 ↗(바깥으로 나감)
        // 휴대폰은 쿠팡 앱을 먼저, 앱이 없으면 웹 검색 화면
        <a
          href={coupangSearchUrl(keyword)}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            // 휴대폰은 쿠팡 앱을 먼저 열어 보고, 안 되면 웹으로 (shopping.ts)
            e.preventDefault();
            openCoupangSearch(keyword);
          }}
          aria-label={`${item.text} 쿠팡에서 검색`}
          className="absolute top-2 right-[52px] flex h-11 w-11 items-center justify-center rounded-full text-sky-deep active:bg-sky-soft"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            {/* 돋보기 (손잡이는 오른쪽 아래) */}
            <circle cx="9.5" cy="12.5" r="5.5" />
            <path d="m13.5 16.5 4.5 4.5" />
            {/* 작은 바깥 화살표 (오른쪽 위, 돋보기와 떨어뜨려 둠) */}
            <path d="M18.5 1.5h4v4" strokeWidth="1.8" />
            <path d="m22.5 1.5-4 4" strokeWidth="1.8" />
          </svg>
        </a>
      )}

      {assignee && (
        // 담당자 이름표: 누르면 고르기 창 (안 정했으면 흐린 '+담당')
        <button
          type="button"
          onClick={assignee.onOpen}
          aria-label={`${item.text} 담당자: ${assignee.spoken ?? assignee.label ?? "안 정함"}. 바꾸기`}
          className="absolute top-2 right-24 flex h-11 w-16 items-center justify-center"
        >
          <span
            className={`max-w-full truncate rounded-full py-1 text-xs font-semibold tabular-nums ${
              assignee.spoken ? "px-2" : "px-2.5"
            } ${
              assignee.label === null
                ? "border border-dashed border-line text-ink-muted/70"
                : done
                  ? "bg-cloud text-ink-muted/70"
                  : "bg-sky-soft text-sky-deep"
            }`}
          >
            {assignee.label ?? "+담당"}
          </span>
        </button>
      )}

      <CardMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={`${item.text} 설정`}
        items={[
          { label: "수정", onSelect: () => setEditing(true) },
          {
            label: "삭제",
            danger: true,
            onSelect: () => {
              if (window.confirm(`'${item.text}'을(를) 준비물에서 삭제할까요?`)) deleteChecklistItem(item.id);
            },
          },
        ]}
      />
    </li>
  );
}
