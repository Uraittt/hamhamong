import Link from "next/link";

// 제목 바로 아래 "다른 여행 보기 ›" (일정·준비물·가계부 탭 공통). 누르면 홈(여행 목록)으로
export default function OtherTripLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      className={`-mt-4 flex h-11 items-center self-start text-sm font-semibold text-sky-deep ${className}`}
    >
      다른 여행 보기 ›
    </Link>
  );
}
