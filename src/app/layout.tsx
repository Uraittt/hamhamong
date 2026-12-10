import type { Metadata, Viewport } from "next";
import AuthGate from "@/components/AuthGate";
import ServiceWorkerSetup from "@/components/ServiceWorkerSetup";
import "./globals.css";

export const metadata: Metadata = {
  title: "햄하몽",
  description: "둘이 함께 짜는 여행 계획",
  // 아이폰에서 홈 화면에 추가했을 때: 주소창 없이 앱처럼 열고, 아이콘 밑 이름은 "햄하몽"
  appleWebApp: {
    capable: true,
    title: "햄하몽",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // 아이폰 노치·홈 바 영역까지 화면을 쓰도록 (여백은 safe-area로 직접 챙김)
  viewportFit: "cover",
  themeColor: "#f3f9fe",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full">
        {/* 넓은 화면(PC)에서도 폰 너비로 가운데 정렬 */}
        {/* 로그인 안 했으면 로그인 화면, 했으면 원래 화면 + 하단 탭 (AuthGate가 결정) */}
        <div className="mx-auto min-h-dvh max-w-[480px] bg-cloud pb-[calc(64px+env(safe-area-inset-bottom))]">
          <AuthGate>{children}</AuthGate>
          <ServiceWorkerSetup />
        </div>
      </body>
    </html>
  );
}
