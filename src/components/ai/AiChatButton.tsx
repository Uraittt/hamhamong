"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import AiChatSheet, { type ChatScreen } from "@/components/ai/AiChatSheet";
import SparkleIcon from "@/components/ai/SparkleIcon";
import { getCurrentTrip, useAppData } from "@/lib/storage";

// 버튼을 띄우는 화면 (하위 화면인 장소 추가·지출 추가 등에서는 숨겨요)
const screens: Record<string, ChatScreen> = {
  "/schedule": "schedule",
  "/checklist": "checklist",
  "/budget": "budget",
};

/**
 * 오른쪽 아래(하단 탭 바로 위)에 떠 있는 ✨ 버튼.
 * 누르면 AI 대화창이 아래에서 올라와요. (지금은 화면만 있고 AI는 아직 연결 전)
 */
export default function AiChatButton() {
  const pathname = usePathname();
  const data = useAppData();
  const [open, setOpen] = useState(false);

  const screen = screens[pathname];
  const trip = data ? getCurrentTrip(data) : null;
  if (!screen || !trip) return null;

  return (
    <>
      {/* 맨 아래 내용이 버튼에 가려지지 않도록 버튼 높이만큼 빈칸 */}
      <div aria-hidden className="h-16" />
      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom)+16px)] z-30 mx-auto flex max-w-[480px] justify-end px-5">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="AI 도우미 열기"
          className="pointer-events-auto flex h-14 w-14 items-center justify-center rounded-full bg-sky-deep text-white shadow-lg shadow-sky-deep/30 active:scale-95"
        >
          <SparkleIcon />
        </button>
      </div>
      {open && <AiChatSheet screen={screen} tripTitle={trip.title} onClose={() => setOpen(false)} />}
    </>
  );
}
