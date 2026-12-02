// 지도 위에 겹쳐 보여주는 안내 (불러오는 중 / 오류 / 장소 없음)
// 오류·불러오는 중은 아래쪽, 장소 없음 안내는 위쪽 → 둘이 동시에 떠도 겹치지 않음
export default function MapStatus({
  text,
  tone = "info",
  position = "bottom",
}: {
  text: string;
  tone?: "info" | "error";
  position?: "top" | "bottom";
}) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`pointer-events-none absolute inset-x-3 rounded-xl px-3 py-2 text-center text-xs font-semibold shadow ${
        position === "top" ? "top-3" : "bottom-3"
      } ${tone === "error" ? "bg-red-50 text-red-600" : "bg-white/95 text-ink-muted"}`}
    >
      {text}
    </div>
  );
}
