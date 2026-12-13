// 항공편: 편명 + 날짜로 조회(서버 /api/flight → AeroDataBox)해서 일정에 넣을 장소로 바꾸기

import { getSupabase } from "@/lib/supabase";
import type { PlaceInput } from "@/types/trip";

/** 공항 한쪽 (서버가 보내 주는 모양) */
export type FlightEnd = {
  iata: string;
  name: string; // 영어 이름 (예: Osaka Kansai)
  city: string;
  lat: number;
  lng: number;
  local: string; // 현지 시각 "2027-01-10 08:50"
  terminal?: string;
};
export type FlightInfo = { number: string; airline: string; departure: FlightEnd; arrival: FlightEnd };

// 한국 사람이 자주 가는 공항은 한글 이름으로
const AIRPORT_KO: Record<string, string> = {
  ICN: "인천공항", GMP: "김포공항", PUS: "김해공항", CJU: "제주공항", TAE: "대구공항", CJJ: "청주공항",
  MWX: "무안공항", YNY: "양양공항", KWJ: "광주공항", RSU: "여수공항", USN: "울산공항",
  NRT: "나리타공항", HND: "하네다공항", KIX: "간사이공항", ITM: "이타미공항", NGO: "주부공항",
  FUK: "후쿠오카공항", CTS: "신치토세공항", OKA: "나하공항", KOJ: "가고시마공항", KMJ: "구마모토공항",
  OIT: "오이타공항", NGS: "나가사키공항", HIJ: "히로시마공항", TAK: "다카마쓰공항", MYJ: "마쓰야마공항",
  SDJ: "센다이공항", KMQ: "고마쓰공항", TOY: "도야마공항", SHI: "미야코 시모지시마공항",
  PEK: "베이징 서우두공항", PKX: "베이징 다싱공항", PVG: "상하이 푸둥공항", SHA: "상하이 훙차오공항",
  TAO: "칭다오공항", DLC: "다롄공항", SHE: "선양공항", CAN: "광저우공항", SZX: "선전공항",
  HKG: "홍콩공항", MFM: "마카오공항", TPE: "타오위안공항", TSA: "쑹산공항", KHH: "가오슝공항",
  BKK: "수완나품공항", DMK: "돈므앙공항", HKT: "푸껫공항", CNX: "치앙마이공항",
  SGN: "떤선녓공항", HAN: "노이바이공항", DAD: "다낭공항", CXR: "깜라인공항", PQC: "푸꾸옥공항",
  MNL: "마닐라공항", CEB: "막탄세부공항", CRK: "클라크공항", MPH: "보라카이(카티클란)공항",
  SIN: "창이공항", KUL: "쿠알라룸푸르공항", BKI: "코타키나발루공항", DPS: "발리 응우라라이공항",
  CGK: "자카르타공항", GUM: "괌공항", SPN: "사이판공항", HNL: "호놀룰루공항",
  LAX: "로스앤젤레스공항", SFO: "샌프란시스코공항", JFK: "뉴욕 JFK공항", SEA: "시애틀공항",
  LAS: "라스베이거스공항", YVR: "밴쿠버공항", YYZ: "토론토공항",
  CDG: "파리 샤를드골공항", LHR: "런던 히스로공항", FCO: "로마 피우미치노공항", BCN: "바르셀로나공항",
  MAD: "마드리드공항", FRA: "프랑크푸르트공항", MUC: "뮌헨공항", AMS: "암스테르담 스키폴공항",
  ZRH: "취리히공항", VIE: "빈공항", PRG: "프라하공항", IST: "이스탄불공항", LIS: "리스본공항",
  SYD: "시드니공항", MEL: "멜버른공항", BNE: "브리즈번공항", AKL: "오클랜드공항",
  DXB: "두바이공항", DOH: "도하공항", ULN: "울란바토르공항", ALA: "알마티공항", TAS: "타슈켄트공항",
};

/** "간사이공항" / 목록에 없으면 "Osaka Kansai 공항" */
export function airportName(end: FlightEnd): string {
  return AIRPORT_KO[end.iata] ?? `${end.name || end.city || end.iata} 공항`;
}

/** 편명 + 날짜로 조회. 로그인한 사람만 (서버가 확인). 못 찾으면 [] */
export async function fetchFlights(number: string, date: string): Promise<FlightInfo[]> {
  const sb = getSupabase();
  const token = sb ? (await sb.auth.getSession()).data.session?.access_token : undefined;
  if (!token) throw new Error("로그인이 필요해요");
  const params = new URLSearchParams({ number, date });
  let res: Response;
  try {
    res = await fetch(`/api/flight?${params}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch {
    throw new Error("인터넷 연결을 확인해 주세요");
  }
  const body = (await res.json().catch(() => ({}))) as { flights?: FlightInfo[]; error?: string };
  if (!res.ok) throw new Error(body.error ?? `조회하지 못했어요 (${res.status})`);
  return body.flights ?? [];
}

const hm = (local: string) => local.slice(11, 16); // "2027-01-10 08:50" → "08:50"

/**
 * 항공편 하나 → 일정에 넣을 장소 2개 (출발 공항, 도착 공항). 카테고리 기타, 시각은 현지 시각
 * 도착이 다음 날이면 메모에 적어요
 */
export function flightPlaces(f: FlightInfo): Omit<PlaceInput, "day">[] {
  const end = (e: FlightEnd, kind: "출발" | "도착") => {
    const name = airportName(e);
    const memoParts = [
      `${f.airline ? `${f.airline} ` : ""}${f.number}`,
      `${f.departure.iata}→${f.arrival.iata}`,
      e.terminal ? `T${e.terminal.replace(/^T/i, "")} ${kind}` : "",
      kind === "도착" && e.local.slice(0, 10) !== f.departure.local.slice(0, 10)
        ? `도착 ${Number(e.local.slice(5, 7))}/${Number(e.local.slice(8, 10))}(다음 날)`
        : "",
    ].filter(Boolean);
    return {
      // 카드 한 줄에 들어가게 짧게 (편명은 메모에)
      name: `${kind === "출발" ? "✈️" : "🛬"} ${name} ${kind}`,
      category: "기타" as const,
      time: hm(e.local),
      memo: memoParts.join(" · "),
      mapUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${e.name} airport ${e.iata}`)}`,
      lat: e.lat,
      lng: e.lng,
    };
  };
  return [end(f.departure, "출발"), end(f.arrival, "도착")];
}
