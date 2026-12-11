// ✨ 반짝이 (그림 파일 없이 코드로 그림)
export default function SparkleIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M10 3.5c.4 3.6 2.4 5.6 6 6-3.6.4-5.6 2.4-6 6-.4-3.6-2.4-5.6-6-6 3.6-.4 5.6-2.4 6-6Z" />
      <path d="M18 13.5c.2 1.8 1.2 2.8 3 3-1.8.2-2.8 1.2-3 3-.2-1.8-1.2-2.8-3-3 1.8-.2 2.8-1.2 3-3Z" />
      <path d="M18.5 2.5c.15 1.1.8 1.75 1.9 1.9-1.1.15-1.75.8-1.9 1.9-.15-1.1-.8-1.75-1.9-1.9 1.1-.15 1.75-.8 1.9-1.9Z" />
    </svg>
  );
}
