"use client";

import { useConnection } from "@/lib/storage";

// "11:30" (오늘) / "12/9 11:30" (다른 날)
function formatSynced(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const hm = `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay ? `오늘 ${hm}` : `${d.getMonth() + 1}/${d.getDate()} ${hm}`;
}

// 인터넷이 끊겼을 때 화면 맨 위 회색 띠 (연결되면 저절로 사라짐)
export default function OfflineBanner() {
  const { offline, syncedAt } = useConnection();
  if (!offline) return null;
  return (
    <div
      role="status"
      className="sticky top-0 z-50 bg-ink/90 backdrop-blur-sm px-5 pt-[calc(6px+env(safe-area-inset-top))] pb-1.5 text-center text-sm text-white"
    >
      <span className="font-semibold">오프라인</span>
      {syncedAt ? ` · ${formatSynced(syncedAt)}에 받은 내용이에요` : " · 인터넷 연결을 확인해 주세요"}
      <span className="block text-xs text-white/80">보기만 할 수 있어요. 연결되면 자동으로 새로 받아요.</span>
    </div>
  );
}
