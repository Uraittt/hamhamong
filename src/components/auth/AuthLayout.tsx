// 로그인·이름 정하기 화면의 공통 틀 (위에 앱 이름, 아래에 흰 카드)
export default function AuthLayout({
  title,
  description,
  children,
}: {
  title: string;
  description?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <main className="flex min-h-[calc(100dvh-64px-env(safe-area-inset-bottom))] flex-col px-5 pt-[calc(56px+env(safe-area-inset-top))] pb-[calc(24px+env(safe-area-inset-bottom))]">
      <div className="mb-8 text-center">
        <p className="text-3xl font-bold text-sky-deep">햄하몽</p>
        <p className="mt-1 text-[15px] text-ink-muted">둘이 함께 짜는 여행 계획</p>
      </div>
      <section className="rounded-3xl bg-white px-5 py-6 shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
        <h1 className="text-lg font-bold">{title}</h1>
        {description && (
          <p className="mt-1 text-[15px] leading-relaxed text-ink-muted">{description}</p>
        )}
        <div className="mt-5">{children}</div>
      </section>
    </main>
  );
}

export const authInputClass =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";

export const authButtonClass =
  "h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-40";
