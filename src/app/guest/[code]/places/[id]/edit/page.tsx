import type { Metadata } from "next";
import { Suspense } from "react";
import GuestOpen from "@/components/guest/GuestOpen";
import PageHeader from "@/components/PageHeader";
import PlaceEditor from "@/components/PlaceEditor";

export const metadata: Metadata = { title: "장소 수정 · 햄하몽" };

// 손님의 장소 수정: /guest/코드/places/장소id/edit (화면은 /schedule/places/…/edit 와 같아요)
async function Body({ params }: { params: Promise<{ code: string; id: string }> }) {
  const { code, id } = await params;
  return (
    <GuestOpen code={code}>
      <PageHeader title="장소 수정" backHref={`/guest/${code}`} />
      <main className="px-5 pb-8">
        <PlaceEditor placeId={id} />
      </main>
    </GuestOpen>
  );
}

export default function GuestEditPlacePage({ params }: PageProps<"/guest/[code]/places/[id]/edit">) {
  return (
    <Suspense>
      <Body params={params} />
    </Suspense>
  );
}
