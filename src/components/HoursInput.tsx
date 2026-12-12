"use client";

import { useState } from "react";
import type { WeeklyHours } from "@/types/trip";
import { WEEKDAY_NAMES, WEEK_ORDER, fromSimpleHours, toSimpleHours } from "@/lib/hours";
import { openPlaceLink } from "@/lib/maps/placeLink";

type HoursInputProps = {
  initial?: WeeklyHours;
  inputClass: string;
  checkUrl?: string; // [카카오맵에서 확인] 링크 (있으면)
  onChange: (hours: WeeklyHours | undefined) => void; // 다 채우면 영업시간, 아니면 undefined
};

// 직접 입력하는 영업시간: 여는 시간·닫는 시간 하나 + 휴무 요일
export default function HoursInput({ initial, inputClass, checkUrl, onChange }: HoursInputProps) {
  const [value, setValue] = useState(() => toSimpleHours(initial));

  const update = (next: typeof value) => {
    setValue(next);
    // 여는 시간과 닫는 시간을 둘 다 넣어야 저장
    onChange(next.open && next.close ? fromSimpleHours(next.open, next.close, next.closedDays) : undefined);
  };

  const toggleDay = (day: number) =>
    update({
      ...value,
      closedDays: value.closedDays.includes(day)
        ? value.closedDays.filter((d) => d !== day)
        : [...value.closedDays, day],
    });

  const partial = (value.open === "") !== (value.close === "");
  const overnight = value.open && value.close && value.close < value.open;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <input
          type="time"
          aria-label="여는 시간"
          className={`${inputClass} h-12 appearance-none`}
          value={value.open}
          onChange={(e) => update({ ...value, open: e.target.value })}
        />
        <span aria-hidden className="text-ink-muted">
          –
        </span>
        <input
          type="time"
          aria-label="닫는 시간"
          className={`${inputClass} h-12 appearance-none`}
          value={value.close}
          onChange={(e) => update({ ...value, close: e.target.value })}
        />
      </div>
      {partial && <p className="text-sm text-ink-muted">여는 시간과 닫는 시간을 모두 넣어 주세요.</p>}
      {overnight && <p className="text-sm text-ink-muted">닫는 시간이 더 이르면 다음날까지 영업으로 저장돼요.</p>}

      <fieldset>
        <legend className="mb-2 text-sm text-ink-muted">휴무 요일 (쉬는 날을 눌러 주세요)</legend>
        <div className="grid grid-cols-7 gap-1">
          {WEEK_ORDER.map((day) => {
            const closed = value.closedDays.includes(day);
            return (
              <button
                key={day}
                type="button"
                aria-pressed={closed}
                aria-label={`${WEEKDAY_NAMES[day]}요일 휴무`}
                onClick={() => toggleDay(day)}
                className={`h-11 rounded-xl border text-sm font-semibold transition-colors ${
                  closed ? "border-red-300 bg-red-50 text-red-500" : "border-line bg-white text-ink-muted"
                }`}
              >
                {WEEKDAY_NAMES[day]}
              </button>
            );
          })}
        </div>
      </fieldset>

      {checkUrl && (
        <a
          href={checkUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            // 휴대폰은 카카오맵 앱을 먼저 (홈 화면 앱 위에 흰 브라우저가 남지 않게)
            e.preventDefault();
            openPlaceLink(checkUrl);
          }}
          className="inline-flex h-11 items-center self-start text-sm font-semibold text-sky-deep"
        >
          카카오맵에서 영업시간 확인 ↗
        </a>
      )}
    </div>
  );
}
