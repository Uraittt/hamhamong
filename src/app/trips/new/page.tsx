import type { Metadata } from "next";
import PageHeader from "@/components/PageHeader";
import TripEditor from "@/components/TripEditor";

export const metadata: Metadata = { title: "새 여행 만들기 · 햄하몽" };

export default function NewTripPage() {
  return (
    <>
      <PageHeader title="새 여행 만들기" backHref="/" />
      <main className="px-5">
        <TripEditor />
      </main>
    </>
  );
}
