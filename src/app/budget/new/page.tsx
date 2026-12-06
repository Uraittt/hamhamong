import type { Metadata } from "next";
import { Suspense } from "react";
import ExpenseEditor from "@/components/ExpenseEditor";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "지출 추가 · 햄하몽" };

export default function NewExpensePage() {
  return (
    <>
      <PageHeader title="지출 추가" backHref="/budget" />
      <main className="px-5 pb-8">
        {/* 주소의 ?day=2 값은 열 때마다 달라서, 그 부분만 나중에 채워 넣음 */}
        <Suspense>
          <ExpenseEditor />
        </Suspense>
      </main>
    </>
  );
}
