// 날짜 계산 도구 모음. 날짜는 "YYYY-MM-DD" 글자로 저장하고, 계산할 때만 Date로 바꿔요.

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];
const DAY_MS = 24 * 60 * 60 * 1000;

/** "2027-03-01" → 그 날짜의 Date (한국 시간 기준 자정) */
function toDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** 오늘 날짜를 "YYYY-MM-DD"로 */
export function todayYmd(): string {
  const now = new Date();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** 두 날짜 사이가 며칠인지 (같은 날이면 0) */
function daysBetween(from: string, to: string): number {
  return Math.round((toDate(to).getTime() - toDate(from).getTime()) / DAY_MS);
}

/** 여행 기간 글자: "3박 4일" / 같은 날이면 "당일치기" */
export function formatDuration(startDate: string, endDate: string): string {
  const nights = daysBetween(startDate, endDate);
  return nights === 0 ? "당일치기" : `${nights}박 ${nights + 1}일`;
}

/** 여행이 며칠짜리인지 (3박 4일 → 4) */
export function tripDayCount(startDate: string, endDate: string): number {
  return daysBetween(startDate, endDate) + 1;
}

/** 오늘이 여행 며칠째인지 (여행 기간이 아니면 null) */
export function todayTripDay(startDate: string, endDate: string, today: string = todayYmd()): number | null {
  if (today < startDate || today > endDate) return null;
  return daysBetween(startDate, today) + 1;
}

/** Day N이 무슨 요일인지 (0=일 … 6=토) */
export function dayWeekday(startDate: string, day: number): number {
  const date = toDate(startDate);
  date.setDate(date.getDate() + day - 1);
  return date.getDay();
}

/** Day N의 날짜: Day 1 = 시작일. "3.2(화)" 형태 */
export function formatDayDate(startDate: string, day: number): string {
  const date = toDate(startDate);
  date.setDate(date.getDate() + day - 1);
  return `${date.getMonth() + 1}.${date.getDate()}(${WEEKDAYS[date.getDay()]})`;
}

/** "3.1(월)" 형태. 올해가 아니면 앞에 연도를 붙여요: "2027.3.1(월)" */
export function formatShort(ymd: string, withYear: boolean): string {
  const date = toDate(ymd);
  const md = `${date.getMonth() + 1}.${date.getDate()}(${WEEKDAYS[date.getDay()]})`;
  return withYear ? `${date.getFullYear()}.${md}` : md;
}

/** 카드에 쓰는 기간: "2027.3.1(월) ~ 3.4(목)" */
export function formatDateRange(startDate: string, endDate: string): string {
  const thisYear = new Date().getFullYear();
  const startYear = toDate(startDate).getFullYear();
  const endYear = toDate(endDate).getFullYear();
  const start = formatShort(startDate, startYear !== thisYear);
  // 해를 넘기는 여행이면 종료일에도 연도 표시
  const end = formatShort(endDate, endYear !== startYear);
  return startDate === endDate ? start : `${start} ~ ${end}`;
}

export type TripStatus =
  | { kind: "upcoming"; label: string } // 출발 전: "D-92"
  | { kind: "ongoing"; label: string } // 여행 중
  | { kind: "past"; label: string }; // 다녀옴

/** 오늘 기준으로 여행이 어떤 상태인지 */
export function getTripStatus(
  startDate: string,
  endDate: string,
  today: string = todayYmd(),
): TripStatus {
  if (today < startDate) {
    return { kind: "upcoming", label: `D-${daysBetween(today, startDate)}` };
  }
  if (today <= endDate) return { kind: "ongoing", label: "여행 중" };
  return { kind: "past", label: "다녀옴" };
}

/** 연·월·일 숫자 → "YYYY-MM-DD" (월은 1~12) */
export function ymdOf(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
