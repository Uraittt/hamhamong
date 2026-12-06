import type { Metadata } from "next";
import { Suspense } from "react";
import ExpenseEditor from "@/components/ExpenseEditor";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "지출 수정 · 햄하몽" };

// 주소 예시: /budget/abc123/edit → id = "abc123"
async function EditExpenseBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ExpenseEditor expenseId={id} />;
}

export default function EditExpensePage({ params }: PageProps<"/budget/[id]/edit">) {
  return (
    <>
      <PageHeader title="지출 수정" backHref="/budget" />
      <main className="px-5 pb-8">
        <Suspense>
          <EditExpenseBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
