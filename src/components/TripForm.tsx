"use client";

import { useConnection } from "@/lib/storage";
import { useState } from "react";
import type { TripInput } from "@/types/trip";
import CityInput, { isCityValid, type CityValue } from "@/components/CityInput";
import { findCity } from "@/data/cities";
import { findUniqueCityByName } from "@/lib/citySearch";
import DateRangeSheet from "@/components/DateRangeSheet";
import { formatDuration, formatShort, tripDayCount } from "@/lib/date";

type TripFormProps = {
  initial?: TripInput; // 수정할 때는 기존 값을 채워서 시작
  placeDays?: number[]; // 수정할 때: 이 여행 장소들이 각각 며칠째에 있는지
  submitLabel: string;
  onSubmit: (input: TripInput) => void;
};

// 여행 기간이 줄면 밀려나는 장소 안내 문구 (없으면 null)
// 예) "Day 4의 장소 2곳은 지워지지 않아요."
function overflowNotice(placeDays: number[], dayCount: number): string | null {
  const overflow = placeDays.filter((d) => d > dayCount);
  if (overflow.length === 0) return null;
  const first = Math.min(...overflow);
  const last = Math.max(...overflow);
  const dayLabel = first === last ? `Day ${first}` : `Day ${first}~${last}`;
  return `${dayLabel}의 장소 ${overflow.length}곳은 지워지지 않아요.`;
}

type TextValues = { title: string; startDate: string; endDate: string };

const EMPTY_TEXT: TextValues = { title: "", startDate: "", endDate: "" };
const EMPTY_CITY: CityValue = { text: "", cityId: null, custom: false, domestic: null };

const inputClass =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";

/** 저장된 여행 → 도시 칸 처음 상태 */
function initialCity(initial: TripInput | undefined): CityValue {
  if (!initial) return EMPTY_CITY;
  const listed = findCity(initial.cityId) ?? (initial.isDomestic === undefined
    ? findUniqueCityByName(initial.city) // 예전에 만든 여행: 이름이 하나만 맞으면 자동 선택
    : undefined);
  if (listed) return { text: listed.name, cityId: listed.id, custom: false, domestic: listed.domestic };
  // 직접 입력했던 도시 (예전 여행이면 국내/해외를 아직 모름 → 한 번 골라야 함)
  return { text: initial.city, cityId: null, custom: true, domestic: initial.isDomestic ?? null };
}

/** 도시 칸 상태 → 저장할 정보 */
function cityFields(city: CityValue): Pick<TripInput, "city" | "cityId" | "country" | "isDomestic" | "cityCenter"> {
  const listed = findCity(city.cityId ?? undefined);
  if (listed) {
    return {
      city: listed.name,
      cityId: listed.id,
      country: listed.country,
      isDomestic: listed.domestic,
      cityCenter: { lat: listed.lat, lng: listed.lng },
    };
  }
  return {
    city: city.text.trim(),
    cityId: undefined, // 예전에 목록 도시였다면 지워지도록 undefined로 명시
    country: city.domestic ? "대한민국" : undefined,
    isDomestic: city.domestic ?? undefined,
    cityCenter: undefined,
  };
}

// 여행 만들기·수정 화면에서 같이 쓰는 입력 양식
export default function TripForm({ initial, placeDays = [], submitLabel, onSubmit }: TripFormProps) {
  const [values, setValues] = useState<TextValues>(initial ?? EMPTY_TEXT);
  const [city, setCity] = useState<CityValue>(() => initialCity(initial));
  const [calendarOpen, setCalendarOpen] = useState(false);

  const set = (key: keyof TextValues) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const title = values.title.trim();
  const bothDates = values.startDate !== "" && values.endDate !== "";
  const dateError = bothDates && values.endDate < values.startDate;
  const canSubmit = title !== "" && isCityValid(city) && bothDates && !dateError;
  // 인터넷이 끊기면 저장 버튼만 잠가요 (쓰던 내용은 그대로)
  const { offline } = useConnection();
  const notice =
    bothDates && !dateError
      ? overflowNotice(placeDays, tripDayCount(values.startDate, values.endDate))
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (offline) return;
    if (!canSubmit) return;
    onSubmit({
      title,
      startDate: values.startDate,
      endDate: values.endDate,
      ...cityFields(city),
    });
    // 화면을 나갔다 다시 와도 지난번에 쓴 글자가 남지 않도록 비움 (새 여행 만들기일 때)
    if (!initial) {
      setValues(EMPTY_TEXT);
      setCity(EMPTY_CITY);
    }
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

      <div className="flex flex-col gap-2">
        <label htmlFor="trip-city" className="text-sm font-semibold">
          도시
        </label>
        <CityInput id="trip-city" value={city} onChange={setCity} inputClass={inputClass} />
      </div>

      <div className="flex flex-col gap-2">
        {/* 두 칸 중 어느 쪽을 눌러도 기간 달력이 열려요 (시작일 → 종료일 이어서 고르기) */}
        <div className="grid grid-cols-2 gap-3">
          {(["startDate", "endDate"] as const).map((key) => (
            <div key={key} className="flex min-w-0 flex-col gap-2">
              <span className="text-sm font-semibold">{key === "startDate" ? "시작일" : "종료일"}</span>
              <button
                type="button"
                onClick={() => setCalendarOpen(true)}
                aria-haspopup="dialog"
                className={`${inputClass} text-left ${values[key] === "" ? "text-ink-muted/60" : ""} ${key === "endDate" && dateError ? "border-red-400" : ""}`}
              >
                {values[key] === ""
                  ? "날짜 선택"
                  : formatShort(values[key], Number(values[key].slice(0, 4)) !== new Date().getFullYear())}
              </button>
            </div>
          ))}
        </div>
        {calendarOpen && (
          <DateRangeSheet
            startDate={values.startDate}
            endDate={values.endDate}
            onClose={() => setCalendarOpen(false)}
            onDone={(startDate, endDate) => {
              setValues((v) => ({ ...v, startDate, endDate }));
              setCalendarOpen(false);
            }}
          />
        )}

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

        {/* 기간을 줄이면 저장하기 전에 미리 안심시켜 주기 */}
        {notice && (
          <div
            role="status"
            className="mt-1 flex gap-2 rounded-2xl bg-sky-soft px-4 py-3 text-sm leading-relaxed text-ink"
          >
            <span aria-hidden className="font-bold text-sky-deep">
              ⓘ
            </span>
            <p>
              <strong className="font-semibold">{notice}</strong>
              <br />
              일정 탭 맨 아래 &lsquo;날짜 미정&rsquo;에 모아 둘게요. 날짜를 다시 늘리면 원래 Day로
              돌아와요.
            </p>
          </div>
        )}
      </div>

      <button
        type="submit"
        disabled={!canSubmit || offline}
        className="mt-2 h-12 w-full rounded-2xl bg-sky-deep text-base font-semibold text-white transition-opacity active:opacity-80 disabled:opacity-40"
      >
        {submitLabel}
      </button>
      {offline && (
        <p role="status" className="-mt-2 text-center text-sm text-ink-muted">
          인터넷이 끊겨서 지금은 저장할 수 없어요. 쓰던 내용은 그대로 있고, 연결되면 저장할 수 있어요.
        </p>
      )}
    </form>
  );
}
