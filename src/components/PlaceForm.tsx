"use client";

import { useConnection } from "@/lib/storage";
import { useState } from "react";
import { PLACE_CATEGORIES, type PlaceCategory, type PlaceInput } from "@/types/trip";
import { CATEGORY_STYLE } from "@/components/PlaceCard";
import PlaceSearch from "@/components/PlaceSearch";
import { hasKey, type LatLng, type MapProvider } from "@/lib/maps/config";
import HoursInput from "@/components/HoursInput";
import { weeklySummary } from "@/lib/hours";
import type { WeeklyHours } from "@/types/trip";

type DayOption = { value: number; label: string };

type PlaceFormProps = {
  dayOptions: DayOption[]; // 고를 수 있는 날짜 목록
  initial: Partial<PlaceInput> & { day: number };
  searchProvider: MapProvider; // 장소 검색에 쓸 지도 (해외 구글 / 국내 카카오)
  searchCenter?: LatLng; // 이 근처 결과를 먼저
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
export default function PlaceForm({
  dayOptions,
  initial,
  searchProvider,
  searchCenter,
  submitLabel,
  onSubmit,
}: PlaceFormProps) {
  const [day, setDay] = useState(initial.day);
  const [name, setName] = useState(initial.name ?? "");
  const [category, setCategory] = useState<PlaceCategory | null>(initial.category ?? null);
  const [time, setTime] = useState(initial.time ?? "");
  const [memo, setMemo] = useState(initial.memo ?? "");
  const [mapText, setMapText] = useState(initial.mapUrl ?? "");
  // 지도 핀 위치 (검색으로 고른 경우만 있음)
  const [coords, setCoords] = useState<LatLng | null>(
    initial.lat !== undefined && initial.lng !== undefined ? { lat: initial.lat, lng: initial.lng } : null,
  );
  const [pickedAddress, setPickedAddress] = useState("");
  // 영업시간: 구글에서 받아왔거나 직접 입력
  const [hours, setHours] = useState<WeeklyHours | undefined>(initial.hours);
  const [hoursSource, setHoursSource] = useState(initial.hoursSource);
  const [hoursInputKey, setHoursInputKey] = useState(0); // 직접 입력 칸을 비우고 새로 그릴 때 사용

  const mapUrl = mapText.trim() === "" ? "" : extractUrl(mapText);
  const mapError = mapUrl === null;
  const canSubmit = name.trim() !== "" && category !== null && !mapError;
  // 인터넷이 끊겨도 저장은 돼요(연결되면 서버로). 장소 검색만 쉬어요
  const { offline } = useConnection();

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
      // 위치를 지웠으면 undefined로 명시해서 예전 위치도 지워지게
      lat: coords?.lat,
      lng: coords?.lng,
      hours,
      hoursSource: hours ? hoursSource : undefined,
    });
  };

  const resetHours = (next?: WeeklyHours, source?: "google" | "manual") => {
    setHours(next);
    setHoursSource(source);
    setHoursInputKey((k) => k + 1);
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      {hasKey(searchProvider) && offline && (
        <p role="status" className="rounded-2xl bg-cloud px-4 py-3 text-sm text-ink-muted">
          인터넷이 끊겨서 장소 검색은 쉬어요. 이름을 직접 적어 저장하면 연결된 뒤 함께 올라가요.
        </p>
      )}
      {hasKey(searchProvider) && !offline && (
        <div className="flex flex-col gap-2">
          <span className="text-sm font-semibold">
            장소 검색 <span className="font-normal text-ink-muted">(고르면 아래 칸이 자동으로 채워져요)</span>
          </span>
          <PlaceSearch
            provider={searchProvider}
            center={searchCenter}
            inputClass={inputClass}
            onPick={(p) => {
              setName(p.name);
              setMapText(p.mapUrl);
              setCoords({ lat: p.lat, lng: p.lng });
              setPickedAddress(p.address);
              if (p.category) setCategory(p.category); // 추천일 뿐, 아래에서 바꿀 수 있음
              // 다른 장소를 골랐으니 영업시간도 새로 (구글은 받아온 값, 없으면 비움)
              resetHours(p.hours, p.hours ? "google" : undefined);
            }}
          />
          {coords ? (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-sky-soft px-4 py-2">
              <p className="min-w-0 text-sm text-sky-deep">
                <span className="font-semibold">📍 지도에 표시돼요</span>
                {pickedAddress && <span className="block truncate text-xs text-ink-muted">{pickedAddress}</span>}
              </p>
              <button
                type="button"
                onClick={() => {
                  setCoords(null);
                  setPickedAddress("");
                }}
                className="h-11 shrink-0 px-2 text-sm font-semibold text-ink-muted"
              >
                위치 지우기
              </button>
            </div>
          ) : (
            <p className="text-xs text-ink-muted">
              검색하지 않고 이름만 적어도 저장돼요. 대신 지도에는 표시되지 않아요.
            </p>
          )}
        </div>
      )}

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

      <div className="flex flex-col gap-2">
        <span className="text-sm font-semibold">
          영업시간{" "}
          <span className="font-normal text-ink-muted">
            {hoursSource === "google" && hours ? "(구글 지도 정보)" : "(선택)"}
          </span>
        </span>
        {hoursSource === "google" && hours ? (
          // 구글에서 받아온 요일별 영업시간 (틀렸으면 지우고 직접 입력)
          <div className="rounded-2xl bg-white p-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              {weeklySummary(hours).map(([day, text]) => (
                <div key={day} className="contents">
                  <dt className="font-semibold">{day}</dt>
                  <dd className={text === "휴무" ? "text-red-500" : "text-ink"}>{text}</dd>
                </div>
              ))}
            </dl>
            <button
              type="button"
              onClick={() => resetHours(undefined, undefined)}
              className="mt-2 h-11 text-sm font-semibold text-ink-muted"
            >
              영업시간 지우고 직접 입력
            </button>
          </div>
        ) : (
          <HoursInput
            key={hoursInputKey}
            initial={hours}
            inputClass={inputClass}
            // 국내(카카오)는 영업시간을 주지 않아서 카카오맵에서 보고 옮겨 적을 수 있게 링크
            checkUrl={searchProvider === "kakao" && mapUrl ? mapUrl : undefined}
            onChange={(next) => {
              setHours(next);
              setHoursSource(next ? "manual" : undefined);
            }}
          />
        )}
      </div>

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
      {offline && (
        <p role="status" className="-mt-2 text-center text-sm text-ink-muted">
          지금은 인터넷이 끊겨 있어요. 저장하면 이 폰에 먼저 보이고, 연결되면 자동으로 올라가요.
        </p>
      )}
    </form>
  );
}
