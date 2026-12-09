import type { MetadataRoute } from "next";

// 홈 화면에 추가(PWA)할 때 폰이 읽는 앱 정보
// Next.js가 이 파일을 /manifest.webmanifest 주소로 만들어 주고, <head>에 자동으로 연결해 줌
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "햄하몽",
    short_name: "햄하몽",
    description: "둘이 함께 짜는 여행 계획",
    lang: "ko",
    start_url: "/",
    scope: "/",
    // 주소창 없이 앱처럼 열기
    display: "standalone",
    orientation: "portrait",
    // 앱이 켜질 때 잠깐 보이는 배경색과 상단 색 (화면 배경인 구름색과 같게)
    background_color: "#f3f9fe",
    theme_color: "#f3f9fe",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      // 안드로이드가 아이콘을 원·물방울 모양으로 자를 때 쓰는 그림 (그림을 가운데로 조금 작게)
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
