"use client";

import { ASSIGN_ALL } from "@/lib/people";
import type { TripMember } from "@/types/trip";

type Props = {
  itemText: string; // 준비물 이름 (창 위에 보여줌)
  members: TripMember[]; // 나 → 들어온 순서
  labelOf: (userId: string) => string; // "나" / "하영"
  current: string | null; // 지금 담당자 (ASSIGN_ALL = 모두, 없으면 null)
  allowAll: boolean; // '모두'를 보여줄지 (08_준비물모두.sql 실행 전이면 false)
  onPick: (who: string | null) => void;
  onClose: () => void;
};

/** 준비물 담당자 고르기: 멤버 중 한 명, 모두(각자 챙김), 또는 안 정함 */
export default function AssigneeSheet({ itemText, members, labelOf, current, allowAll, onPick, onClose }: Props) {
  const options: { id: string | null; label: string; hint?: string }[] = [
    ...members.map((m) => ({ id: m.userId, label: labelOf(m.userId) })),
    ...(allowAll ? [{ id: ASSIGN_ALL, label: "모두", hint: "각자 챙기고 각자 체크해요" }] : []),
    { id: null, label: "안 정함" },
  ];

  return (
    <div className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="담당자 고르기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[80dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl">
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
        <ul className="flex flex-col gap-2 overflow-y-auto overscroll-contain px-5 pt-3 pb-[calc(20px+env(safe-area-inset-bottom))]">
          {options.map((o) => {
            const selected = o.id === current;
            return (
              <li key={o.id ?? "none"}>
                <button
                  type="button"
                  aria-pressed={selected}
                  onClick={() => onPick(o.id)}
                  className={`flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left active:bg-sky-soft ${
                    selected ? "border-sky-deep bg-sky-soft/60" : "border-line"
                  }`}
                >
                  <span className="min-w-0">
                    <span className={`block text-base font-bold ${o.id === null ? "text-ink-muted" : ""}`}>{o.label}</span>
                    {o.hint && <span className="block text-sm text-ink-muted">{o.hint}</span>}
                  </span>
                  {selected && (
                    <svg className="ml-auto shrink-0 text-sky-deep" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="m5 12 5 5 9-10" />
                    </svg>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
