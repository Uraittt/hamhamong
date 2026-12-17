import type { Metadata } from "next";
import { Suspense } from "react";
import GuestOpen from "@/components/guest/GuestOpen";
import PageHeader from "@/components/PageHeader";
import PlaceEditor from "@/components/PlaceEditor";

export const metadata: Metadata = { title: "장소 추가 · 햄하몽" };

// 손님의 장소 추가: /guest/코드/places/new?day=2 (화면은 /schedule/places/new 와 같아요)
async function Body({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return (
    <GuestOpen code={code}>
      <PageHeader title="장소 추가" backHref={`/guest/${code}`} />
      <main className="px-5 pb-8">
        <PlaceEditor />
      </main>
    </GuestOpen>
  );
}

export default function GuestNewPlacePage({ params }: PageProps<"/guest/[code]/places/new">) {
  return (
    <Suspense>
      <Body params={params} />
    </Suspense>
  );
}
