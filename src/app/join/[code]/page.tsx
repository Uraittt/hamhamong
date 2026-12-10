import type { Metadata } from "next";
import { Suspense } from "react";
import JoinTrip from "@/components/JoinTrip";

export const metadata: Metadata = { title: "여행 초대 · 햄하몽" };

// 주소 예시: /join/3f2a… → 초대 코드 = "3f2a…"
// 로그인 전이면 AuthGate가 로그인 화면을 먼저 보여주고, 로그인하면 이 화면으로 돌아와요
async function JoinBody({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <JoinTrip code={code} />;
}

export default function JoinPage({ params }: PageProps<"/join/[code]">) {
  return (
    <Suspense>
      <JoinBody params={params} />
    </Suspense>
  );
}
