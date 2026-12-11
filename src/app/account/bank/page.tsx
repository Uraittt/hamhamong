import type { Metadata } from "next";
import BankAccountView from "@/components/BankAccountView";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "정산 계좌 · 햄하몽" };

// 내 이름 버튼 → [정산 계좌]
export default function BankAccountPage() {
  return (
    <>
      <PageHeader title="정산 계좌" backHref="/" />
      <main className="px-5 pb-8">
        <BankAccountView />
      </main>
    </>
  );
}
