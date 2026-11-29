import type { Metadata } from "next";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import PlaceEditor from "@/components/PlaceEditor";

export const metadata: Metadata = { title: "장소 추가 · 햄하몽" };

export default function NewPlacePage() {
  return (
    <>
      <PageHeader title="장소 추가" backHref="/schedule" />
      <main className="px-5 pb-8">
        {/* 주소의 ?day=2 값은 열 때마다 달라서, 그 부분만 나중에 채워 넣음 */}
        <Suspense>
          <PlaceEditor />
        </Suspense>
      </main>
    </>
  );
}
