// 영업시간 도구: 구글 정보 변환, 직접 입력 변환, "그날 영업/휴무" 글자 만들기

import type { TimeRange, WeeklyHours } from "@/types/trip";

export const WEEKDAY_NAMES = ["일", "월", "화", "수", "목", "금", "토"];
/** 화면에 보여줄 요일 순서 (월요일부터) */
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

const pad = (n: number) => String(n).padStart(2, "0");
const hhmm = (hour: number, minute: number) => `${pad(hour)}:${pad(minute)}`;

/** 구글 정기 영업시간 → 요일별 영업시간 (정보가 없으면 undefined) */
export function fromGoogleHours(
  opening: google.maps.places.OpeningHours | null | undefined,
): WeeklyHours | undefined {
  if (!opening || opening.periods.length === 0) return undefined;
  const week: WeeklyHours = [[], [], [], [], [], [], []];
  for (const period of opening.periods) {
    const open = period.open;
    // 닫는 시간이 없으면 24시간 영업
    if (!period.close) {
      if (opening.periods.length === 1) return week.map(() => [{ open: "00:00", close: "24:00" }]);
      week[open.day].push({ open: hhmm(open.hour, open.minute), close: "24:00" });
      continue;
    }
    const close = period.close;
    // 다음날 자정(0:00)에 닫으면 "24:00"으로 표시
    const closeText =
      close.day !== open.day && close.hour === 0 && close.minute === 0 ? "24:00" : hhmm(close.hour, close.minute);
    week[open.day].push({ open: hhmm(open.hour, open.minute), close: closeText });
  }
  return week;
}

/** 직접 입력(시간 하나 + 휴무 요일) → 요일별 영업시간 */
export function fromSimpleHours(open: string, close: string, closedDays: number[]): WeeklyHours {
  return WEEKDAY_NAMES.map((_, day) => (closedDays.includes(day) ? [] : [{ open, close }]));
}

/** 요일별 영업시간 → 직접 입력 칸에 다시 채울 값 */
export function toSimpleHours(hours: WeeklyHours | undefined) {
  const firstOpen = hours?.find((ranges) => ranges.length > 0)?.[0];
  return {
    open: firstOpen?.open ?? "",
    close: firstOpen?.close ?? "",
    closedDays: hours ? hours.flatMap((ranges, day) => (ranges.length === 0 ? [day] : [])) : [],
  };
}

/** "10:00–22:00" / 닫는 시간이 더 이르면 "18:00–다음날 02:00" / "24시간 영업" */
export function formatRange({ open, close }: TimeRange): string {
  if (open === "00:00" && close === "24:00") return "24시간 영업";
  return close < open ? `${open}–다음날 ${close}` : `${open}–${close}`;
}

export function formatRanges(ranges: TimeRange[]): string {
  return ranges.map(formatRange).join(", ");
}

/** 그날(요일)의 영업 상태 */
export function statusOnWeekday(hours: WeeklyHours, weekday: number) {
  const ranges = hours[weekday] ?? [];
  if (ranges.length === 0) {
    return { open: false as const, text: `휴무일 (${WEEKDAY_NAMES[weekday]}요일 휴무)` };
  }
  return { open: true as const, text: `영업 ${formatRanges(ranges)}` };
}

/** 요일별 요약 (월요일부터): [["월", "10:00–22:00"], ["화", "휴무"], …] */
export function weeklySummary(hours: WeeklyHours): [string, string][] {
  return WEEK_ORDER.map((day) => [
    WEEKDAY_NAMES[day],
    hours[day].length === 0 ? "휴무" : formatRanges(hours[day]),
  ]);
}
