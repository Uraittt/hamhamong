import type { Metadata } from "next";
import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "일정 · 햄하몽" };

export default function SchedulePage() {
  return (
    <>
      <PageHeader title="일정" />
      <main className="px-5">
        <EmptyState
          icon="🗓️"
          title="먼저 여행을 만들어 주세요"
          description="여행을 만들면 Day 1, Day 2… 날짜별 일정을 짤 수 있어요."
        />
      </main>
    </>
  );
}
