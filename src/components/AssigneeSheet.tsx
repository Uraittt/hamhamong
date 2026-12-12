"use client";

import { useRef, useState } from "react";
import type { ChecklistOwner } from "@/lib/people";
import type { TripMember } from "@/types/trip";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";

type Props = {
  itemText: string; // 준비물 이름 (창 위에 보여줌)
  members: TripMember[]; // 나 → 들어온 순서
  labelOf: (userId: string) => string; // "나" / "하영"
  current: ChecklistOwner; // 지금 담당
  allowGroups: boolean; // '모두'·여러 명을 쓸 수 있는지 (08·09 SQL 실행 전이면 false → 한 명만)
  onPick: (owner: ChecklistOwner) => void;
  onClose: () => void;
};

const CheckBox = ({ on }: { on: boolean }) => (
  <span
    aria-hidden
    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 ${
      on ? "border-sky-deep bg-sky-deep" : "border-line bg-white"
    }`}
  >
    {on && (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="m5 12 5 5 9-10" />
      </svg>
    )}
  </span>
);

/** "나로" / "하영으로" / "민수로" (받침 없거나 ㄹ받침이면 '로') */
function withRo(name: string): string {
  const code = name.charCodeAt(name.length - 1) - 0xac00;
  if (code < 0 || code > 11171) return `${name}(으)로`;
  const jong = code % 28;
  return `${name}${jong === 0 || jong === 8 ? "로" : "으로"}`;
}

const Tick = () => (
  <svg className="ml-auto shrink-0 text-sky-deep" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="m5 12 5 5 9-10" />
  </svg>
);

/**
 * 준비물 담당 고르기
 * - 멤버 칸을 체크해서 한 명 또는 여러 명 → [N명으로 정하기] (여러 명이면 그 사람들이 각자 체크)
 * - 모두: 나중에 들어올 사람까지, 각자 체크
 * - 안 정함
 */
export default function AssigneeSheet({ itemText, members, labelOf, current, allowGroups, onPick, onClose }: Props) {
  // 팝업이 떠 있는 동안 뒤 화면이 움직이지 않게
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  // 지금 담당이 체크된 채로 열어요 ('모두'면 멤버 전원)
  const [selected, setSelected] = useState<string[]>(
    current.kind === "one"
      ? [current.id]
      : current.kind === "some"
        ? current.ids
        : current.kind === "all"
          ? members.map((m) => m.userId)
          : [],
  );
  const toggle = (id: string) =>
    setSelected((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      // 여러 명을 쓸 수 없으면(SQL 실행 전) 한 명만
      return allowGroups ? [...prev, id] : [id];
    });
  // 멤버 순서대로
  const picked = members.map((m) => m.userId).filter((id) => selected.includes(id));
  // 전원을 고르면 '모두'로 저장돼요 (나중에 들어올 사람 포함)
  const everyone = members.length >= 2 && picked.length === members.length;
  const confirmLabel =
    picked.length === 0
      ? "챙길 사람을 골라 주세요"
      : picked.length === 1
        ? `${withRo(labelOf(picked[0]))} 정하기`
        : everyone
          ? "모두로 정하기 (각자 체크)"
          : `${picked.length}명으로 정하기 (각자 체크)`;

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="담당자 고르기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[85dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl">
        <div className="flex items-center border-b border-line px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">누가 챙길까요?</h2>
            <p className="truncate text-sm text-ink-muted">{itemText}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-3 ml-auto flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-2 overflow-y-auto overscroll-contain px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))]">
          {allowGroups && <p className="text-sm text-ink-muted">여러 명을 고르면 고른 사람이 각자 체크해요.</p>}
          <ul aria-label="챙길 사람" className="flex flex-col gap-2">
            {members.map((m) => {
              const on = selected.includes(m.userId);
              return (
                <li key={m.userId}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    onClick={() => toggle(m.userId)}
                    className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left active:bg-sky-soft ${
                      on ? "border-sky-deep bg-sky-soft/60" : "border-line"
                    }`}
                  >
                    <CheckBox on={on} />
                    <span className="text-base font-bold">{labelOf(m.userId)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button
            type="button"
            disabled={picked.length === 0}
            onClick={() => onPick(picked.length === 1 ? { kind: "one", id: picked[0] } : { kind: "some", ids: picked })}
            className="h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80 disabled:opacity-40"
          >
            {confirmLabel}
          </button>

          <div aria-hidden className="my-1 h-px bg-line" />

          {allowGroups && (
            <button
              type="button"
              aria-pressed={current.kind === "all"}
              onClick={() => onPick({ kind: "all" })}
              className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left active:bg-sky-soft ${
                current.kind === "all" ? "border-sky-deep bg-sky-soft/60" : "border-line"
              }`}
            >
              <span className="min-w-0">
                <span className="block text-base font-bold">모두</span>
                <span className="block text-sm text-ink-muted">나중에 들어올 사람까지, 각자 체크해요</span>
              </span>
              {current.kind === "all" && <Tick />}
            </button>
          )}
          <button
            type="button"
            aria-pressed={current.kind === "none"}
            onClick={() => onPick({ kind: "none" })}
            className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left active:bg-sky-soft ${
              current.kind === "none" ? "border-sky-deep bg-sky-soft/60" : "border-line"
            }`}
          >
            <span className="text-base font-bold text-ink-muted">안 정함</span>
            {current.kind === "none" && <Tick />}
          </button>
        </div>
      </div>
    </div>
  );
}
