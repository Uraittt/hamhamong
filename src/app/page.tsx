import PageHeader from "@/components/PageHeader";
import TripList from "@/components/TripList";

export default function HomePage() {
  return (
    <>
      <PageHeader title="햄하몽" subtitle="둘이 함께 짜는 여행 계획" />
      <main className="px-5 pb-6">
        <TripList />
      </main>
    </>
  );
}
