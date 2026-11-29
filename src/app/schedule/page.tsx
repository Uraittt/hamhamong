import type { Metadata } from "next";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "일정 · 햄하몽" };

export default function SchedulePage() {
  return (
    <>
      <PageHeader title="일정" />
      <main className="px-5">
        <CurrentTripNotice
          icon="🗓️"
          noTripDescription="여행을 만들면 Day 1, Day 2… 날짜별 일정을 짤 수 있어요."
          comingSoon="날짜별 일정표는 곧 만들어요."
        />
      </main>
    </>
  );
}
