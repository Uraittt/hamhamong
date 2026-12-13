// 햄하몽 서비스 워커 (라이브러리 없이 직접 만든 작은 파일)
// 하는 일: 인터넷이 끊겨도 앱 화면이 열리도록, 한 번 받은 화면·코드 파일을 폰에 저장해 둔다.
// - 앱 코드 파일(/_next/static/…): 이름에 내용이 박혀 있어서 바뀌지 않음 → 저장본 먼저 사용
// - 화면(페이지)과 그 밖의 파일: 인터넷 먼저 → 실패하면 저장본
// - 여행 데이터(Supabase)는 다른 주소라서 여기서 건드리지 않음 (데이터 보관은 앱 코드가 따로 함)
// 등록할 때 주소 뒤에 ?v=배포번호 를 붙이므로, 새로 배포하면 이 파일이 새 버전으로 바뀌고 옛 저장본은 지운다.

const VERSION = new URL(self.location.href).searchParams.get("v") || "dev";
const CACHE = `hamhamong-${VERSION}`;

// 주소가 고정된 화면들: 처음 설치될 때 미리 받아 둠 (안 열어 본 화면도 끊긴 동안 열리게)
// 주소에 여행 번호가 들어가는 화면(여행 수정, 함께하기 등)은 열어 본 것만 저장돼요.
const PAGES = [
  "/",
  "/schedule",
  "/schedule/places/new",
  "/checklist",
  "/checklist/template",
  "/budget",
  "/budget/new",
  "/trips/new",
  "/account/bank",
];

async function precache() {
  const cache = await caches.open(CACHE);
  const files = new Set();
  await Promise.allSettled(
    PAGES.map(async (path) => {
      const res = await fetch(path, { cache: "no-cache" });
      if (!res.ok) return;
      const html = await res.clone().text();
      await cache.put(path, res);
      // 그 화면이 쓰는 앱 코드 파일도 함께
      for (const m of html.matchAll(/\/_next\/static\/[^"'\s)\\]+/g)) files.add(m[0]);
    }),
  );
  await Promise.allSettled(
    [...files].map(async (file) => {
      if (await cache.match(file)) return;
      const res = await fetch(file);
      if (res.ok) await cache.put(file, res);
    }),
  );
}

self.addEventListener("install", (event) => {
  // 미리 받기는 최선을 다하되, 일부가 실패해도 설치는 계속
  event.waitUntil(precache().catch(() => {}));
  // 새 버전은 기다리지 않고 바로 자리를 잡음
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // 옛 버전 저장본 정리
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith("hamhamong-") && n !== CACHE)
          .map((n) => caches.delete(n)),
      );
      await self.clients.claim();
    })(),
  );
});

function offlinePage() {
  const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>햄하몽</title>
<style>body{margin:0;font-family:system-ui,-apple-system,sans-serif;background:#f3f9fe;color:#1f2933;display:flex;min-height:100dvh;align-items:center;justify-content:center;text-align:center;padding:24px}
a{display:inline-block;margin-top:16px;padding:12px 20px;border-radius:12px;background:#1877c0;color:#fff;text-decoration:none;font-weight:600}</style>
</head><body><div><p style="font-size:40px;margin:0">📴</p>
<p style="font-weight:700;margin:12px 0 4px">인터넷이 끊겨서 이 화면은 열 수 없어요</p>
<p style="margin:0;color:#6b7785;font-size:14px">한 번 열어 본 화면만 끊긴 동안에도 볼 수 있어요.</p>
<a href="/">홈으로</a></div></body></html>`;
  return new Response(html, {
    headers: { "Content-Type": "text/html; charset=utf-8" },
  });
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) cache.put(request, res.clone());
  return res;
}

async function networkFirst(request, isPage) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(request);
    // 정상 응답만 저장 (로그인 같은 다른 곳으로 넘어간 응답은 저장 안 함)
    if (res.ok && res.type === "basic") cache.put(request, res.clone());
    return res;
  } catch (err) {
    const hit =
      (await cache.match(request)) ||
      (isPage ? await cache.match(request, { ignoreSearch: true }) : undefined);
    if (hit) return hit;
    if (isPage) return offlinePage();
    throw err;
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  // 다른 주소(Supabase, 지도, 구글 등)는 손대지 않음
  if (url.origin !== self.location.origin) return;
  // 이 파일 자신과 Next 개발용 주소는 제외
  if (url.pathname === "/sw.js" || url.pathname.startsWith("/_next/webpack-hmr")) return;
  // 서버 조회(항공편 등)는 그때그때 새로: 보관하지 않음
  if (url.pathname.startsWith("/api/")) return;
  if (request.headers.has("range")) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }
  event.respondWith(networkFirst(request, request.mode === "navigate"));
});
