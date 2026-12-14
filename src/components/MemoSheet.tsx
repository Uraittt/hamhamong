"use client";

import { useEffect, useRef, useState } from "react";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";
import { useKeyboardInset } from "@/lib/useKeyboardInset";

export const MEMO_MAX = 300; // 메모 글자 수 한도 (카드에 3줄까지 보이니 넉넉히)

type Props = {
  title: string; // 예: "Day 2 메모 추가", "메모 고치기"
  initial?: string; // 고칠 때 원래 글
  submitLabel: string; // 예: "일정에 넣기", "저장"
  onSubmit: (text: string) => void;
  onClose: () => void;
};

/** 일정 [+ 메모] / 메모 카드 탭 → 아래에서 올라오는 메모 입력 창 */
export default function MemoSheet({ title, initial = "", submitLabel, onSubmit, onClose }: Props) {
  // 팝업이 떠 있는 동안 뒤 화면이 움직이지 않게
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  // 키패드가 올라오면 시트를 키패드 바로 위로
  const keyboard = useKeyboardInset();
  const [text, setText] = useState(initial);
  // 처음 열 때 바로 쓸 수 있게 입력 칸에 커서. 뒤 화면은 밀지 않게(preventScroll)
  const textRef = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    textRef.current?.focus({ preventScroll: true });
  }, []);
  const trimmed = text.trim();
  const canSubmit = trimmed !== "" && trimmed !== initial.trim();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (canSubmit) onSubmit(trimmed);
  };

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <form
        onSubmit={handleSubmit}
        className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[80dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl"
        style={
          keyboard.inset > 0 && keyboard.visibleHeight
            ? { bottom: keyboard.inset, maxHeight: Math.round(keyboard.visibleHeight * 0.92) }
            : undefined
        }
      >
        <div className="flex items-center border-b border-line px-5 pt-3 pb-3">
          <div className="min-w-0">
            <h2 className="text-lg font-bold">
              <span aria-hidden>📝 </span>
              {title}
            </h2>
            <p className="text-sm text-ink-muted">여행 중에 챙길 것을 적어 두세요</p>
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
        <div className="flex flex-col gap-3 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(20px+env(safe-area-inset-bottom))]">
          <label className="sr-only" htmlFor="memo-text">
            메모
          </label>
          <textarea
            id="memo-text"
            ref={textRef}
            rows={4}
            maxLength={MEMO_MAX}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={"예) 우산 챙기기\n예) 여기서 교통카드 충전"}
            className="w-full resize-none rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-base leading-6 text-ink outline-none placeholder:text-ink-muted/60 focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
          />
          <p className="-mt-1 text-right text-xs text-ink-muted">
            {text.length}/{MEMO_MAX}
          </p>
          <button
            type="submit"
            disabled={!canSubmit}
            className="flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white disabled:bg-line disabled:text-ink-muted"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
