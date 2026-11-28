import type { Metadata } from "next";
import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "준비물 · 햄하몽" };

export default function ChecklistPage() {
  return (
    <>
      <PageHeader title="준비물" />
      <main className="px-5">
        <EmptyState
          icon="🧳"
          title="먼저 여행을 만들어 주세요"
          description="여행을 만들면 챙길 물건을 체크리스트로 관리할 수 있어요."
        />
      </main>
    </>
  );
}
