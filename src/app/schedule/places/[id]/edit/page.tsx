import type { Metadata } from "next";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import PlaceEditor from "@/components/PlaceEditor";

export const metadata: Metadata = { title: "장소 수정 · 햄하몽" };

// 주소 예시: /schedule/places/abc123/edit → id = "abc123"
async function EditPlaceBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlaceEditor placeId={id} />;
}

export default function EditPlacePage({ params }: PageProps<"/schedule/places/[id]/edit">) {
  return (
    <>
      <PageHeader title="장소 수정" backHref="/schedule" />
      <main className="px-5 pb-8">
        <Suspense>
          <EditPlaceBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
