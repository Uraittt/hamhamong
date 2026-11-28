type PageHeaderProps = {
  title: string;
  subtitle?: string;
};

// 화면 맨 위 제목 영역 (아이폰 노치만큼 위쪽 여백을 자동으로 확보)
export default function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <header className="bg-gradient-to-b from-sky-soft to-cloud px-5 pt-[calc(20px+env(safe-area-inset-top))] pb-6">
      <h1 className="text-2xl font-bold">{title}</h1>
      {subtitle && <p className="mt-1 text-[15px] text-ink-muted">{subtitle}</p>}
    </header>
  );
}
