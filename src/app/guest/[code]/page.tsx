import type { Metadata } from "next";
import { Suspense } from "react";
import GuestOpen from "@/components/guest/GuestOpen";
import ScheduleView from "@/components/ScheduleView";

export const metadata: Metadata = { title: "공유받은 일정 · 햄하몽" };

// 주소 예시: /guest/3f2a… → 손님 링크 코드 = "3f2a…" (로그인 없이 열려요. AuthGate가 통과시켜요)
// 손님의 일정 화면은 이 주소 그대로 보여줘요 (주소를 다른 브라우저로 열어도 같은 일정, 2026-12-17)
async function GuestBody({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <GuestOpen code={code}>
      <ScheduleView />
    </GuestOpen>
  );
}

export default function GuestPage({ params }: PageProps<"/guest/[code]">) {
  return (
    <Suspense>
      <GuestBody params={params} />
    </Suspense>
  );
}
