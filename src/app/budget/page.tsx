import type { Metadata } from "next";
import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "가계부 · 햄하몽" };

export default function BudgetPage() {
  return (
    <>
      <PageHeader title="가계부" />
      <main className="px-5">
        <EmptyState
          icon="💰"
          title="먼저 여행을 만들어 주세요"
          description="여행을 만들면 쓴 돈과 결제자를 기록하고 합계를 볼 수 있어요."
        />
      </main>
    </>
  );
}
