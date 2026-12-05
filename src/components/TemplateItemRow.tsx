"use client";

import { useState } from "react";

type TemplateItemRowProps = {
  text: string;
  onRename: (text: string) => void;
  onRemove: () => void;
};

// 기본 준비물 한 줄: 이름을 누르면 그 자리에서 수정, ✕로 빼기
export default function TemplateItemRow({ text, onRename, onRemove }: TemplateItemRowProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);

  const finish = () => {
    const next = draft.trim();
    if (next !== "" && next !== text) onRename(next);
    setDraft(next === "" ? text : next);
    setEditing(false);
  };

  if (editing) {
    return (
      <li className="flex items-center gap-2 py-1">
        <input
          autoFocus
          aria-label={`${text} 이름 수정`}
          value={draft}
          maxLength={40}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              finish();
            }
            if (e.key === "Escape") {
              setDraft(text);
              setEditing(false);
            }
          }}
          onBlur={finish}
          enterKeyHint="done"
          className="h-11 min-w-0 flex-1 rounded-xl border border-sky-brand px-3 text-base outline-none ring-2 ring-sky-soft"
        />
      </li>
    );
  }

  return (
    <li className="flex items-center gap-1">
      <button
        type="button"
        onClick={() => setEditing(true)}
        aria-label={`${text} 이름 수정`}
        className="flex h-11 min-w-0 flex-1 items-center rounded-xl px-1 text-left text-base active:bg-sky-soft"
      >
        <span className="truncate">{text}</span>
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`${text} 빼기`}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg text-ink-muted active:bg-red-50 active:text-red-500"
      >
        ✕
      </button>
    </li>
  );
}
