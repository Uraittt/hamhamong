"use client";

import { useId, useState } from "react";
import { cityDetail, findCity } from "@/data/cities";
import { searchCities } from "@/lib/citySearch";

/** 도시 칸의 상태 */
export type CityValue = {
  text: string; // 칸에 보이는 글자
  cityId: string | null; // 목록에서 고른 도시 (안 골랐으면 null)
  custom: boolean; // "직접 입력하기"를 눌렀는지
  domestic: boolean | null; // 직접 입력일 때 고른 국내/해외
};

/** 저장할 수 있는 상태인지: 목록에서 골랐거나, 직접 입력 + 국내/해외 선택 */
export function isCityValid(v: CityValue): boolean {
  if (v.text.trim() === "") return false;
  return v.cityId !== null || (v.custom && v.domestic !== null);
}

type CityInputProps = {
  id: string; // 위 "도시" 글자와 연결하는 이름
  value: CityValue;
  onChange: (value: CityValue) => void;
  inputClass: string;
};

// 도시 칸 + 아래로 펼쳐지는 추천 목록 + (직접 입력일 때) 국내/해외 버튼
export default function CityInput({ id, value, onChange, inputClass }: CityInputProps) {
  const [focused, setFocused] = useState(false);
  const listId = useId();

  const selected = findCity(value.cityId ?? undefined);
  const query = value.text.trim();
  const listOpen = focused && query !== "" && !selected && !value.custom;
  const results = listOpen ? searchCities(query) : [];

  // 목록 버튼을 누를 때 입력칸이 먼저 포커스를 잃어 목록이 사라지지 않도록
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div className="flex flex-col gap-2">
      <div className="relative">
        <input
          id={id}
          role="combobox"
          aria-expanded={listOpen}
          aria-controls={listId}
          aria-autocomplete="list"
          className={inputClass}
          value={value.text}
          onChange={(e) =>
            // 글자를 고치면 선택이 풀리고 다시 검색
            onChange({ text: e.target.value, cityId: null, custom: false, domestic: null })
          }
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="예) 오사카"
          maxLength={30}
          autoComplete="off"
          enterKeyHint="next"
        />

        {listOpen && (
          <ul
            id={listId}
            role="listbox"
            className="absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-80 overflow-y-auto rounded-2xl border border-line bg-white py-1 shadow-lg"
          >
            {results.map((city) => (
              <li key={city.id} role="option" aria-selected={false}>
                <button
                  type="button"
                  onMouseDown={keepFocus}
                  // 고르면 목록은 저절로 닫혀요 (선택된 상태에선 목록을 안 보여주므로).
                  // 커서는 칸에 남아 있어서, 글자를 다시 고치면 목록이 바로 다시 떠요.
                  onClick={() =>
                    onChange({ text: city.name, cityId: city.id, custom: false, domestic: city.domestic })
                  }
                  className="flex h-12 w-full items-center justify-between gap-3 px-4 text-left active:bg-sky-soft"
                >
                  <span className="truncate text-base font-semibold">{city.name}</span>
                  <span className="shrink-0 text-sm text-ink-muted">{cityDetail(city)}</span>
                </button>
              </li>
            ))}
            <li role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={keepFocus}
                onClick={() => onChange({ ...value, cityId: null, custom: true, domestic: null })}
                className={`flex h-12 w-full items-center gap-2 px-4 text-left text-base text-sky-deep active:bg-sky-soft ${
                  results.length > 0 ? "border-t border-line" : ""
                }`}
              >
                <span aria-hidden>✏️</span>
                <span className="truncate">
                  &lsquo;{query}&rsquo; 직접 입력하기
                </span>
              </button>
            </li>
          </ul>
        )}
      </div>

      {/* 목록에서 고른 경우: 판단 결과를 작게 보여줌 */}
      {selected && (
        <p className="text-sm font-semibold text-sky-deep">
          {/* 국기 그림 글자(🇰🇷)는 윈도우에서 "KR"로 보여서 🏠 사용 */}
          {selected.domestic ? "🏠 국내 여행" : "✈️ 해외 여행"} · {cityDetail(selected)}
        </p>
      )}

      {/* 직접 입력한 경우에만 국내/해외를 물어봄 */}
      {value.custom && (
        <div className="flex flex-col gap-2 rounded-2xl bg-white p-3">
          <p className="text-sm text-ink-muted">
            목록에 없는 도시예요. 국내인가요, 해외인가요?
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "🏠 국내", domestic: true },
              { label: "✈️ 해외", domestic: false },
            ].map((o) => {
              const on = value.domestic === o.domestic;
              return (
                <button
                  key={o.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => onChange({ ...value, domestic: o.domestic })}
                  className={`h-12 rounded-2xl border text-base font-semibold transition-colors ${
                    on ? "border-sky-deep bg-sky-soft text-sky-deep" : "border-line bg-white text-ink-muted"
                  }`}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
