"use client";

import { useState } from "react";
import type { TripInput } from "@/types/trip";
import { formatDuration } from "@/lib/date";

type TripFormProps = {
  initial?: TripInput; // 수정할 때는 기존 값을 채워서 시작
  submitLabel: string;
  onSubmit: (input: TripInput) => void;
};

const EMPTY: TripInput = { title: "", city: "", startDate: "", endDate: "" };

const inputClass =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";

// 여행 만들기·수정 화면에서 같이 쓰는 입력 양식
export default function TripForm({ initial, submitLabel, onSubmit }: TripFormProps) {
  const [values, setValues] = useState<TripInput>(initial ?? EMPTY);

  const set = (key: keyof TripInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const title = values.title.trim();
  const city = values.city.trim();
  const bothDates = values.startDate !== "" && values.endDate !== "";
  const dateError = bothDates && values.endDate < values.startDate;
  const canSubmit = title !== "" && city !== "" && bothDates && !dateError;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({ ...values, title, city });
    // 화면을 나갔다 다시 와도 지난번에 쓴 글자가 남지 않도록 비움 (새 여행 만들기일 때)
    if (!initial) setValues(EMPTY);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">여행 이름</span>
        <input
          className={inputClass}
          value={values.title}
          onChange={set("title")}
          placeholder="예) 오사카 먹방 여행"
          maxLength={40}
          enterKeyHint="next"
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">도시</span>
        <input
          className={inputClass}
          value={values.city}
          onChange={set("city")}
          placeholder="예) 오사카"
          maxLength={30}
          enterKeyHint="next"
        />
      </label>

      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-2 gap-3">
          <label className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-semibold">시작일</span>
            <input
              type="date"
              className={`${inputClass} appearance-none`}
              value={values.startDate}
              onChange={set("startDate")}
            />
          </label>
          <label className="flex min-w-0 flex-col gap-2">
            <span className="text-sm font-semibold">종료일</span>
            <input
              type="date"
              className={`${inputClass} appearance-none ${dateError ? "border-red-400" : ""}`}
              value={values.endDate}
              min={values.startDate || undefined}
              onChange={set("endDate")}
              aria-invalid={dateError}
            />
          </label>
        </div>

        {/* 날짜를 다 고르면 기간을, 잘못 골랐으면 안내 문구를 보여줌 */}
        {dateError ? (
          <p className="text-sm font-medium text-red-500" role="alert">
            종료일은 시작일과 같거나 뒤여야 해요.
          </p>
        ) : (
          bothDates && (
            <p className="text-sm font-semibold text-sky-deep">
              {formatDuration(values.startDate, values.endDate)}
            </p>
          )
        )}
      </div>

      <button
        type="submit"
        disabled={!canSubmit}
        className="mt-2 h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-40"
      >
        {submitLabel}
      </button>
    </form>
  );
}
