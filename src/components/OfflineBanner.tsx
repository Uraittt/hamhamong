"use client";

import { useEffect, useRef } from "react";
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
  const { offline, syncedAt, unsent } = useConnection();
  const ref = useRef<HTMLDivElement>(null);

  // 띠의 높이를 CSS 변수(--top-bar)로 알려 줌 → 일정 탭의 고정 영역이 띠 바로 아래에 붙도록
  useEffect(() => {
    const el = ref.current;
    if (!offline || !el) return;
    const root = document.documentElement;
    const update = () => root.style.setProperty("--top-bar", `${el.offsetHeight}px`);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--top-bar");
    };
  }, [offline]);

  if (!offline) return null;
  return (
    <div
      ref={ref}
      role="status"
      className="sticky top-0 z-50 bg-ink/90 backdrop-blur-sm px-5 pt-[calc(6px+env(safe-area-inset-top))] pb-1.5 text-center text-sm text-white"
    >
      <span className="font-semibold">오프라인</span>
      {syncedAt ? ` · ${formatSynced(syncedAt)}에 받은 내용이에요` : " · 인터넷 연결을 확인해 주세요"}
      <span className="block text-xs text-white/80">
        {unsent > 0
          ? `고친 내용 ${unsent}개는 연결되면 저장돼요.`
          : "일정·준비물·가계부는 고칠 수 있어요. 연결되면 저장돼요."}
      </span>
    </div>
  );
}
