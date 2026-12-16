import type { Metadata } from "next";
import { Suspense } from "react";
import GuestOpen from "@/components/guest/GuestOpen";

export const metadata: Metadata = { title: "공유받은 일정 · 햄하몽" };

// 주소 예시: /guest/3f2a… → 손님 링크 코드 = "3f2a…" (로그인 없이 열려요. AuthGate가 통과시켜요)
async function GuestBody({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <GuestOpen code={code} />;
}

export default function GuestPage({ params }: PageProps<"/guest/[code]">) {
  return (
    <Suspense>
      <GuestBody params={params} />
    </Suspense>
  );
}
