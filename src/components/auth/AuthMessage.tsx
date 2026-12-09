type AuthMessageProps = {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
};

// 로그인 전후 잠깐 보이는 안내 화면 (불러오는 중, 오류 등)
export default function AuthMessage({ title, description, actionLabel, onAction }: AuthMessageProps) {
  return (
    <main className="flex min-h-[calc(100dvh-64px-env(safe-area-inset-bottom))] flex-col items-center justify-center px-8 pt-[env(safe-area-inset-top)] text-center">
      <p className="text-2xl font-bold text-sky-deep">햄하몽</p>
      <h1 className="mt-6 text-lg font-bold">{title}</h1>
      {description && (
        <p className="mt-2 text-[15px] leading-relaxed text-ink-muted">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 h-12 w-full max-w-xs rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80"
        >
          {actionLabel}
        </button>
      )}
    </main>
  );
}
