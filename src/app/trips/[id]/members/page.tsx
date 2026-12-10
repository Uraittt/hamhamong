import type { Metadata } from "next";
import { Suspense } from "react";
import PageHeader from "@/components/PageHeader";
import TripMembers from "@/components/TripMembers";

export const metadata: Metadata = { title: "함께하기 · 햄하몽" };

// 주소 예시: /trips/abc123/members → id = "abc123"
async function MembersBody({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TripMembers tripId={id} />;
}

export default function TripMembersPage({ params }: PageProps<"/trips/[id]/members">) {
  return (
    <>
      <PageHeader title="함께하기" backHref="/" />
      <main className="px-5 pb-8">
        <Suspense>
          <MembersBody params={params} />
        </Suspense>
      </main>
    </>
  );
}
