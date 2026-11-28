type EmptyStateProps = {
  icon: string;
  title: string;
  description?: string;
  children?: React.ReactNode; // 버튼 등 아래에 붙일 내용
};

// "아직 ~ 없어요" 안내 카드 (여러 화면에서 같이 사용)
export default function EmptyState({
  icon,
  title,
  description,
  children,
}: EmptyStateProps) {
  return (
    <section className="flex flex-col items-center rounded-3xl bg-white px-6 py-10 text-center shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
      <div
        className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-sky-soft text-3xl"
        aria-hidden
      >
        {icon}
      </div>
      <h2 className="text-lg font-bold">{title}</h2>
      {description && (
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">
          {description}
        </p>
      )}
      {children && <div className="mt-6 w-full">{children}</div>}
    </section>
  );
}
