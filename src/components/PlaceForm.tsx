"use client";

import { useState } from "react";
import { PLACE_CATEGORIES, type PlaceCategory, type PlaceInput } from "@/types/trip";
import { CATEGORY_STYLE } from "@/components/PlaceCard";

type DayOption = { value: number; label: string };

type PlaceFormProps = {
  dayOptions: DayOption[]; // 고를 수 있는 날짜 목록
  initial: Partial<PlaceInput> & { day: number };
  submitLabel: string;
  onSubmit: (input: PlaceInput) => void;
};

const inputClass =
  "w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";

// 붙여 넣은 글에서 링크만 뽑기 (지도 앱의 "공유" 문구에는 설명 글이 섞여 있어요)
function extractUrl(text: string): string | null {
  const match = text.match(/https?:\/\/\S+/);
  return match ? match[0] : null;
}

// 장소 추가·수정 화면에서 같이 쓰는 입력 양식
export default function PlaceForm({ dayOptions, initial, submitLabel, onSubmit }: PlaceFormProps) {
  const [day, setDay] = useState(initial.day);
  const [name, setName] = useState(initial.name ?? "");
  const [category, setCategory] = useState<PlaceCategory | null>(initial.category ?? null);
  const [time, setTime] = useState(initial.time ?? "");
  const [memo, setMemo] = useState(initial.memo ?? "");
  const [mapText, setMapText] = useState(initial.mapUrl ?? "");

  const mapUrl = mapText.trim() === "" ? "" : extractUrl(mapText);
  const mapError = mapUrl === null;
  const canSubmit = name.trim() !== "" && category !== null && !mapError;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    onSubmit({
      day,
      name: name.trim(),
      category,
      // 비어 있는 선택 칸은 저장하지 않음
      time: time || undefined,
      memo: memo.trim() || undefined,
      mapUrl: mapUrl || undefined,
    });
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">날짜</span>
        <select
          className={`${inputClass} h-12 appearance-none`}
          value={day}
          onChange={(e) => setDay(Number(e.target.value))}
        >
          {dayOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">장소 이름</span>
        <input
          className={`${inputClass} h-12`}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="예) 이치란 라멘"
          maxLength={50}
          enterKeyHint="next"
        />
      </label>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-semibold">카테고리</legend>
        <div className="grid grid-cols-4 gap-2">
          {PLACE_CATEGORIES.map((c) => {
            const selected = category === c;
            return (
              <button
                key={c}
                type="button"
                aria-pressed={selected}
                onClick={() => setCategory(c)}
                className={`flex h-14 flex-col items-center justify-center rounded-2xl border text-sm font-semibold transition-colors ${
                  selected
                    ? "border-sky-deep bg-sky-soft text-sky-deep"
                    : "border-line bg-white text-ink-muted"
                }`}
              >
                <span aria-hidden className="text-lg leading-none">
                  {CATEGORY_STYLE[c].icon}
                </span>
                {c}
              </button>
            );
          })}
        </div>
      </fieldset>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          시간 <span className="font-normal text-ink-muted">(선택)</span>
        </span>
        <input
          type="time"
          className={`${inputClass} h-12 appearance-none`}
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          메모 <span className="font-normal text-ink-muted">(선택)</span>
        </span>
        <textarea
          className={`${inputClass} min-h-24 py-3`}
          value={memo}
          onChange={(e) => setMemo(e.target.value)}
          placeholder="예) 줄 길면 옆 가게"
          maxLength={200}
          rows={3}
        />
      </label>

      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          지도 링크 <span className="font-normal text-ink-muted">(선택)</span>
        </span>
        <input
          // 설명 글이 섞인 공유 문구도 받을 수 있게 일반 글자 칸 사용 (링크만 뽑아서 저장)
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          className={`${inputClass} h-12 ${mapError ? "border-red-400" : ""}`}
          value={mapText}
          onChange={(e) => setMapText(e.target.value)}
          placeholder="지도 앱의 '공유 → 링크 복사' 붙여 넣기"
          aria-invalid={mapError}
        />
        {mapError && (
          <p className="text-sm font-medium text-red-500" role="alert">
            링크를 찾지 못했어요. https://로 시작하는 주소를 넣어 주세요.
          </p>
        )}
      </label>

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
