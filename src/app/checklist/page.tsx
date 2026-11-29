import type { Metadata } from "next";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = { title: "준비물 · 햄하몽" };

export default function ChecklistPage() {
  return (
    <>
      <PageHeader title="준비물" />
      <main className="px-5">
        <CurrentTripNotice
          icon="🧳"
          noTripDescription="여행을 만들면 챙길 물건을 체크리스트로 관리할 수 있어요."
          comingSoon="준비물 체크리스트는 곧 만들어요."
        />
      </main>
    </>
  );
}
