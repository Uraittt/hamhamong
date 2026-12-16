// 손님용 앱 정보 (2026-12-16)
// 손님이 홈 화면에 추가하면 아이콘을 눌렀을 때 바로 그 손님 링크(/guest/코드)가 열리도록,
// 시작 주소(start_url)만 링크마다 다르게 해요. 나머지는 src/app/manifest.ts 와 같아요.
export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const safe = /^[0-9a-f]{16,64}$/i.test(code) ? code : "";
  const start = safe ? `/guest/${safe}` : "/";
  const manifest = {
    id: start,
    name: "햄하몽",
    short_name: "햄하몽",
    description: "공유받은 여행 일정",
    lang: "ko",
    start_url: start,
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3f9fe",
    theme_color: "#f3f9fe",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}
