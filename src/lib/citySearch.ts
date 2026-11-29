// 도시 자동완성 검색 규칙
// 1) 앞글자가 맞는 도시 → 2) 다른 이름(영어 등) 앞글자가 맞는 도시 → 3) 중간에 들어 있는 도시
// 같은 등급 안에서는 인기순(목록 순서). 최대 8개.
//
// 한글 특별 처리
// - 초성 검색: "ㄷㅋ" → 도쿄
// - 치는 중인 글자: "도쿄"를 치다 보면 잠깐 "돜"이 되는데, 이때도 도쿄를 찾음

import { CITIES, type City } from "@/data/cities";

const MAX_RESULTS = 8;

const HANGUL_START = 0xac00;
const HANGUL_END = 0xd7a3;
// 초성 19개, 받침 28개(첫 칸은 "받침 없음")
const CHO = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";
const JONG = ["", "ㄱ", "ㄲ", "ㄳ", "ㄴ", "ㄵ", "ㄶ", "ㄷ", "ㄹ", "ㄺ", "ㄻ", "ㄼ", "ㄽ", "ㄾ", "ㄿ", "ㅀ", "ㅁ", "ㅂ", "ㅄ", "ㅅ", "ㅆ", "ㅇ", "ㅈ", "ㅊ", "ㅋ", "ㅌ", "ㅍ", "ㅎ"];

type Syllable = { cho: string; vowel: number; jong: string };

/** 한글 한 글자를 초성·중성·받침으로 나누기 ("도" → ㄷ, ㅗ, 없음). 한글이 아니면 null */
function split(ch: string): Syllable | null {
  const code = ch.charCodeAt(0);
  if (code < HANGUL_START || code > HANGUL_END) return null;
  const offset = code - HANGUL_START;
  return {
    cho: CHO[Math.floor(offset / 588)],
    vowel: Math.floor((offset % 588) / 28),
    jong: JONG[offset % 28],
  };
}

const isConsonant = (ch: string) => CHO.includes(ch);

/** 검색어 한 글자(q)가 대상 글자(t)와 맞는지. isLast: 검색어의 마지막 글자(아직 치는 중일 수 있음) */
function charMatches(q: string, t: string, next: string | undefined, isLast: boolean): boolean {
  if (q === t) return true;
  // 초성만 친 경우: "ㄷ" ↔ "도"
  if (isConsonant(q)) return split(t)?.cho === q;
  if (!isLast) return false;

  // 마지막 글자는 치는 중일 수 있음
  const qs = split(q);
  const ts = split(t);
  if (!qs || !ts || qs.cho !== ts.cho || qs.vowel !== ts.vowel) return false;
  // "도" 까지 친 상태 → "독", "돈"… 모두 후보
  if (qs.jong === "") return true;
  // "돜" = "도" + 다음 글자의 첫 자음 "ㅋ" → "도쿄"
  if (ts.jong === "" && next !== undefined) return split(next)?.cho === qs.jong;
  return false;
}

/** target의 start 위치부터 query가 맞는지 */
function matchesAt(target: string, query: string, start: number): boolean {
  if (start + query.length > target.length) return false;
  for (let i = 0; i < query.length; i++) {
    const isLast = i === query.length - 1;
    if (!charMatches(query[i], target[start + i], target[start + i + 1], isLast)) return false;
  }
  return true;
}

// 띄어쓰기·점·대소문자 무시 ("워싱턴 D.C." ↔ "워싱턴dc")
const normalize = (s: string) => s.toLowerCase().replace(/[\s.]/g, "");

/** 검색어에 맞는 도시들 (점수 낮을수록 위) */
export function searchCities(rawQuery: string): City[] {
  const query = normalize(rawQuery);
  if (query === "") return [];

  const scored: { city: City; score: number; rank: number }[] = [];
  CITIES.forEach((city, rank) => {
    const name = normalize(city.name);
    const aliases = city.aliases.map(normalize);
    let score: number | null = null;
    if (matchesAt(name, query, 0)) score = 0;
    else if (aliases.some((a) => matchesAt(a, query, 0))) score = 1;
    else {
      for (let i = 1; i < name.length && score === null; i++) {
        if (matchesAt(name, query, i)) score = 2;
      }
    }
    if (score !== null) scored.push({ city, score, rank });
  });

  return scored
    .sort((a, b) => a.score - b.score || a.rank - b.rank)
    .slice(0, MAX_RESULTS)
    .map((s) => s.city);
}

/** 기존 여행처럼 도시 이름만 있을 때: 이름이 정확히 하나만 맞으면 그 도시 */
export function findUniqueCityByName(name: string): City | undefined {
  const matches = CITIES.filter((c) => c.name === name.trim());
  return matches.length === 1 ? matches[0] : undefined;
}
