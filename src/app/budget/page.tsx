import type { Metadata } from "next";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "가계부 · 햄하몽" };

export default function BudgetPage() {
  return (
    <>
      <PageHeader title="가계부" />
      <main className="px-5">
        <CurrentTripNotice
          icon="💰"
          noTripDescription="여행을 만들면 쓴 돈과 결제자를 기록하고 합계를 볼 수 있어요."
          comingSoon="여행 가계부는 곧 만들어요."
        />
      </main>
    </>
  );
}
