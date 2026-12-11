"use client";

import { useEffect } from "react";
import { clearSaveError, useSaveError } from "@/lib/storage";

const SHOW_MS = 6000; // 6초 뒤 저절로 사라짐

// 저장 실패 안내줄 (하단 탭 바로 위)
export default function SaveErrorToast() {
  const error = useSaveError();

  useEffect(() => {
    if (!error) return;
    const timer = setTimeout(clearSaveError, SHOW_MS);
    return () => clearTimeout(timer);
  }, [error]);

  if (!error) return null;
  return (
    <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom)+12px)] z-[60] mx-auto max-w-[480px] px-5">
      <div
        role={error.tone === "error" ? "alert" : "status"}
        className={`flex min-h-12 items-center justify-between gap-3 rounded-2xl px-4 py-2 text-sm text-white shadow-lg ${
          error.tone === "error" ? "bg-red-600" : "bg-sky-deep"
        }`}
      >
        <span>
          <span className="font-semibold">{error.message}</span>
          <br />
          {error.detail}
        </span>
        <button
          type="button"
          onClick={clearSaveError}
          aria-label="안내 닫기"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-lg"
        >
          ✕
        </button>
      </div>
    </div>
  );
}
