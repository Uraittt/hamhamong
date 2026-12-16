"use client";

import { useState } from "react";
import { canPromptInstall, isIos, promptInstall } from "@/lib/installApp";

// 손님에게 "홈 화면에 추가" 안내 (2026-12-16)
// 아이폰은 Safari와 홈 화면 앱이 저장 공간을 따로 써서, 고치기 전에 먼저 추가하라고 알려요
export default function InstallGuideSheet({ onClose }: { onClose: () => void }) {
  const ios = isIos();
  const [canInstall] = useState(canPromptInstall);

  async function handleInstall() {
    await promptInstall();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={onClose}>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="install-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[480px] rounded-t-3xl bg-white px-5 pt-6 pb-[calc(20px+env(safe-area-inset-bottom))]"
      >
        <h2 id="install-title" className="text-lg font-bold">
          📲 홈 화면에 추가해 두세요
        </h2>
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          앱처럼 아이콘으로 바로 열 수 있고, 고친 일정이 이 폰에 오래 남아요.
        </p>
        {ios && (
          <p className="mt-2 rounded-2xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-800">
            아이폰은 브라우저와 홈 화면 앱이 저장 공간을 따로 써요. 브라우저에서 고친 내용은 홈 화면 앱으로 넘어가지
            않으니, <b>고치기 전에 먼저 추가</b>해 주세요.
          </p>
        )}

        {ios ? (
          <ol className="mt-4 flex flex-col gap-2 text-[15px] leading-relaxed">
            <li>
              <b>1.</b> 브라우저의 공유 버튼
              <span aria-hidden className="mx-1 inline-block rounded-md border border-line px-1.5 text-sm">
                ⬆︎
              </span>
              을 눌러요. (안 보이면 ⋯ 버튼 안에 있어요)
            </li>
            <li>
              <b>2.</b> <b>홈 화면에 추가</b>를 눌러요.
            </li>
            <li>
              <b>3.</b> 홈 화면에 생긴 <b>햄하몽</b> 아이콘으로 열어요.
            </li>
          </ol>
        ) : canInstall ? (
          <button
            type="button"
            onClick={handleInstall}
            className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80"
          >
            앱 설치
          </button>
        ) : (
          <p className="mt-4 text-[15px] leading-relaxed">
            브라우저 메뉴(⋮)에서 <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 눌러요.
          </p>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-4 flex h-12 w-full items-center justify-center rounded-2xl bg-cloud text-base font-semibold text-ink-muted active:opacity-80"
        >
          다음에
        </button>
      </section>
    </div>
  );
}
