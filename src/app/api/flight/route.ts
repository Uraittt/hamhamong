// 항공편 조회 (서버에서만 돌아요): GET /api/flight?number=KE723&date=2027-01-10
//
// AeroDataBox(RapidAPI) 키는 비밀이라 브라우저에 보내지 않고 여기(서버)에서만 써요.
// 아무나 이 주소로 조회해서 무료 사용량을 다 쓰지 못하게, 햄하몽에 로그인한 사람만 받아요.
// (요청에 붙어 온 Supabase 로그인 표를 Supabase에 물어봐서 확인)

import type { FlightEnd, FlightInfo } from "@/lib/flights";

type AdbAirport = {
  iata?: string;
  name?: string;
  shortName?: string;
  municipalityName?: string;
  location?: { lat: number; lon: number };
  countryCode?: string;
};
type AdbMovement = {
  airport?: AdbAirport;
  scheduledTime?: { local?: string };
  terminal?: string;
};
type AdbFlight = {
  number?: string;
  airline?: { name?: string; iata?: string };
  departure?: AdbMovement;
  arrival?: AdbMovement;
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });

function toEnd(m: AdbMovement | undefined): FlightEnd | null {
  const a = m?.airport;
  const local = m?.scheduledTime?.local;
  if (!a?.location || !local) return null;
  return {
    iata: a.iata ?? "",
    name: a.name ?? a.shortName ?? "",
    city: a.municipalityName ?? "",
    lat: a.location.lat,
    lng: a.location.lon,
    local: local.slice(0, 16), // "2027-01-10 08:50+09:00" → "2027-01-10 08:50"
    terminal: m?.terminal,
  };
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const number = (url.searchParams.get("number") ?? "").toUpperCase().replace(/[\s-]/g, "");
  const date = url.searchParams.get("date") ?? "";
  if (!/^[A-Z0-9]{2}\d{1,4}[A-Z]?$/.test(number)) return json({ error: "편명을 확인해 주세요 (예: KE723)" }, 400);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return json({ error: "날짜를 확인해 주세요" }, 400);

  // 1) 로그인한 사람인지
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!supabaseUrl || !supabaseKey || !token) return json({ error: "로그인이 필요해요" }, 401);
  const who = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: supabaseKey, Authorization: `Bearer ${token}` },
  }).catch(() => null);
  if (!who?.ok) return json({ error: "로그인이 필요해요" }, 401);

  // 2) AeroDataBox에 물어보기
  const key = process.env.AERODATABOX_RAPIDAPI_KEY;
  if (!key) return json({ error: "서버에 항공편 조회 키가 없어요 (AERODATABOX_RAPIDAPI_KEY)" }, 500);
  const ask = () =>
    fetch(
      `https://aerodatabox.p.rapidapi.com/flights/number/${encodeURIComponent(number)}/${date}?withAircraftImage=false&withLocation=false`,
      { headers: { "X-RapidAPI-Key": key, "X-RapidAPI-Host": "aerodatabox.p.rapidapi.com" }, cache: "no-store" },
    );
  let res: Response;
  try {
    res = await ask();
    // 무료 요금제는 1초에 한 번쯤만 받아요: 막히면 잠깐 기다렸다 한 번 더
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 1500));
      res = await ask();
    }
  } catch {
    return json({ error: "항공편 정보에 연결하지 못했어요. 잠시 뒤 다시 해 주세요" }, 502);
  }
  if (res.status === 204 || res.status === 404) return json({ flights: [] });
  if (res.status === 429)
    return json({ error: "조회가 몰려서 잠깐 막혔어요. 잠시 뒤 다시 해 주세요 (이번 달 무료 사용량을 다 썼을 수도 있어요)" }, 429);
  if (!res.ok) return json({ error: `항공편 정보를 받지 못했어요 (${res.status})` }, 502);

  const raw = (await res.json().catch(() => [])) as AdbFlight[];
  const flights: FlightInfo[] = (Array.isArray(raw) ? raw : [])
    .map((f) => {
      const departure = toEnd(f.departure);
      const arrival = toEnd(f.arrival);
      if (!departure || !arrival) return null;
      return {
        number: (f.number ?? number).replace(/\s/g, ""),
        airline: f.airline?.name ?? "",
        departure,
        arrival,
      };
    })
    .filter((f): f is FlightInfo => f !== null);
  return json({ flights });
}
