import type { Metadata } from "next";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import TripEditor from "@/components/TripEditor";

export const metadata: Metadata = { title: "여행 수정 · 햄하몽" };

// 주소 예시: /trips/abc123/edit → id = "abc123"
async function EditTripBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TripEditor tripId={id} />;
}

export default function EditTripPage({ params }: PageProps<"/trips/[id]/edit">) {
  return (
    <>
      <PageHeader title="여행 수정" backHref="/" />
      <main className="px-5">
        {/* 주소 속 id는 열 때마다 달라서, 그 부분만 나중에 채워 넣음 */}
        <Suspense>
          <EditTripBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
