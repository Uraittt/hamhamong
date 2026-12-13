import Link from "next/link";

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  backHref?: string; // 있으면 제목 왼쪽에 "뒤로" 화살표 표시
  action?: React.ReactNode; // 제목 오른쪽에 붙일 버튼 (예: 내 이름 메뉴)
};

// 화면 맨 위 제목 영역 (아이폰 노치만큼 위쪽 여백을 자동으로 확보)
export default function PageHeader({ title, subtitle, backHref, action }: PageHeaderProps) {
  return (
    <header className="bg-gradient-to-b from-sky-soft to-cloud px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-6">
      <div className="flex items-center gap-1">
        {backHref && (
          <Link
            href={backHref}
            aria-label="뒤로 가기"
            className="-ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink active:bg-sky-soft"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden
            >
              <path d="m15 5-7 7 7 7" />
            </svg>
          </Link>
        )}
        <h1 className="min-w-0 text-2xl font-bold break-words">{title}</h1>
        {/* 버튼(44px)이 제목 줄(32px)보다 커도 헤더 높이는 그대로 */}
        {action && <div className="-my-1.5 ml-auto">{action}</div>}
      </div>
      {subtitle && <p className="mt-1 text-[15px] text-ink-muted">{subtitle}</p>}
    </header>
  );
}
