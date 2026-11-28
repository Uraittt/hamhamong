import EmptyState from "@/components/EmptyState";
import PageHeader from "@/components/PageHeader";

export default function HomePage() {
  return (
    <>
      <PageHeader title="햄하몽" subtitle="둘이 함께 짜는 여행 계획" />
      <main className="px-5">
        <EmptyState
          icon="✈️"
          title="아직 여행이 없어요"
          description="첫 여행을 만들고 함께 일정을 채워 보세요."
        >
          {/* 다음 단계(여행 만들기)에서 실제로 동작하도록 연결 예정 */}
          <button
            type="button"
            disabled
            className="h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white disabled:opacity-60"
          >
            + 새 여행 만들기 (준비 중)
          </button>
        </EmptyState>
      </main>
    </>
  );
}
