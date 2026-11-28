import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import BottomTabBar from "@/components/BottomTabBar";
import "./globals.css";

export const metadata: Metadata = {
  title: "햄하몽",
  description: "둘이 함께 짜는 여행 계획",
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
        <div className="mx-auto min-h-dvh max-w-[480px] bg-cloud pb-[calc(64px+env(safe-area-inset-bottom))]">
          {children}
        </div>
        <Suspense>
          <BottomTabBar />
        </Suspense>
      </body>
    </html>
  );
}
