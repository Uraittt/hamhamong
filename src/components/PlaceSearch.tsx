"use client";

import { useId, useRef, useState } from "react";
import type { LatLng, MapProvider } from "@/lib/maps/config";
import {
  createPlaceSearcher,
  type PickedPlace,
  type PlaceSearcher,
  type PlaceSuggestion,
  type SearchScope,
} from "@/lib/maps/placeSearch";

const MIN_LENGTH = 2; // 두 글자 이상 쳐야 검색 (요청 아끼기)
const DEBOUNCE_MS = 300; // 타자를 멈추고 0.3초 뒤에 검색

type PlaceSearchProps = {
  provider: MapProvider;
  center?: LatLng; // 이 근처 결과를 먼저
  inputClass: string;
  onPick: (place: PickedPlace) => void;
  scope?: SearchScope; // "lodging"이면 숙박 시설만 ([🏨 숙소] 창)
  placeholder?: string;
  emptyText?: string; // 결과가 없을 때 안내
  autoFocus?: boolean;
  // true면 결과를 떠 있는 작은 창 대신 칸 아래에 그냥 나열 (숙소 창: 키패드를 내려도 남고, 창째 끌어서 내려 보기)
  inline?: boolean;
};

// 장소 검색 칸 + 결과 목록
export default function PlaceSearch({
  provider,
  center,
  inputClass,
  onPick,
  scope = "all",
  placeholder,
  emptyText = "검색 결과가 없어요. 아래에 이름만 직접 적어도 저장할 수 있어요.",
  autoFocus = false,
  inline = false,
}: PlaceSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaceSuggestion[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [focused, setFocused] = useState(false);
  const listId = useId();

  const searcher = useRef<Promise<PlaceSearcher> | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const requestNo = useRef(0); // 늦게 도착한 예전 검색 결과는 버리기 위한 번호

  // 지도 스크립트는 처음 검색할 때 한 번만 불러옴
  const getSearcher = () => {
    if (!searcher.current) {
      searcher.current = createPlaceSearcher(provider, center, scope);
      searcher.current.catch(() => (searcher.current = null)); // 실패하면 다음에 다시 시도
    }
    return searcher.current;
  };

  const handleChange = (value: string) => {
    setQuery(value);
    if (timer.current) clearTimeout(timer.current);
    const q = value.trim();
    if (q.length < MIN_LENGTH) {
      requestNo.current++;
      setResults([]);
      setState("idle");
      return;
    }
    timer.current = setTimeout(async () => {
      const no = ++requestNo.current;
      setState("loading");
      try {
        const found = await (await getSearcher()).search(q);
        if (no !== requestNo.current) return;
        setResults(found);
        setState("done");
      } catch {
        if (no !== requestNo.current) return;
        setResults([]);
        setState("error");
      }
    }, DEBOUNCE_MS);
  };

  const handlePick = async (id: string) => {
    try {
      const picked = await (await getSearcher()).pick(id);
      onPick(picked);
      requestNo.current++;
      setQuery("");
      setResults([]);
      setState("idle");
    } catch {
      setState("error");
    }
  };

  // 나열 방식은 칸에서 커서가 빠져도(키패드를 내려도) 결과를 계속 보여줘요
  const open = (inline || focused) && state !== "idle";
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();

  return (
    <div className="relative">
      {/* 돋보기는 입력 칸 기준으로 (결과를 칸 아래에 나열할 때도 칸 안에 있게) */}
      <div className="relative">
        <input
          role="combobox"
          aria-expanded={open}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-label="장소 검색"
          className={`${inputClass} h-12 pl-11`}
          value={query}
          onChange={(e) => handleChange(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder={placeholder ?? (provider === "google" ? "구글 지도에서 장소 검색" : "카카오맵에서 장소 검색")}
          autoFocus={autoFocus}
          autoComplete="off"
          enterKeyHint="search"
        />
        <span aria-hidden className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-base">
          🔍
        </span>
      </div>

      {open && (
        <ul
          id={listId}
          role="listbox"
          className={
            inline
              ? "mt-2 rounded-2xl border border-line bg-white py-1"
              : "absolute inset-x-0 top-[calc(100%+6px)] z-30 max-h-80 overflow-y-auto rounded-2xl border border-line bg-white py-1 shadow-lg"
          }
        >
          {state === "loading" && results.length === 0 && (
            <li className="px-4 py-3 text-sm text-ink-muted">검색 중…</li>
          )}
          {state === "done" && results.length === 0 && (
            <li className="px-4 py-3 text-sm text-ink-muted">{emptyText}</li>
          )}
          {state === "error" && (
            <li className="px-4 py-3 text-sm text-red-500">
              장소 검색에 실패했어요. 잠시 뒤 다시 시도하거나, 이름만 직접 적어 주세요.
            </li>
          )}
          {results.map((r) => (
            <li key={r.id} role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={keepFocus}
                onClick={() => handlePick(r.id)}
                className="flex min-h-14 w-full flex-col justify-center px-4 py-2 text-left active:bg-sky-soft"
              >
                <span className="text-base font-semibold">{r.name}</span>
                {r.address && <span className="text-xs text-ink-muted">{r.address}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
