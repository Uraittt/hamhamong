"use client";

import { useEffect, useState } from "react";
import type { Trip } from "@/types/trip";
import { findCurrency, tripCurrency } from "@/data/currencies";
import { fetchKrwRate } from "@/lib/exchangeRate";
import { fetchCurrentWeather, geocodeCity, weatherLabel, type CurrentWeather } from "@/lib/weather";
import { todayYmd } from "@/lib/date";

type Props = {
  trip: Trip;
  firstPoint: { lat: number; lng: number } | null; // 도시 좌표를 모를 때 쓸 첫 장소 위치
};

type Saved = {
  v: 1;
  fetchedAt: string; // 조회한 시각 (ISO)
  weather: CurrentWeather | null;
  rate: { currency: string; krw: number; date: string } | null; // 해외만
};

const WEATHER_TTL_MS = 30 * 60 * 1000; // 30분마다 새로
const cacheKey = (tripId: string) => `hamhamong:wx:${tripId}`;

function readSaved(tripId: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(cacheKey(tripId));
    const s = raw ? (JSON.parse(raw) as Saved) : null;
    return s?.v === 1 ? s : null;
  } catch {
    return null;
  }
}

// "12/13"
const md = (ymd: string) => `${Number(ymd.slice(5, 7))}/${Number(ymd.slice(8, 10))}`;
const hm = (iso: string) => {
  const d = new Date(iso);
  return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
};

/**
 * 일정 탭 오른쪽 위: 여행 도시의 지금 날씨 (해외면 + 환율). 조회한 날짜를 함께 보여줘요 (2026-12-13 HM 님)
 * - 날씨: Open-Meteo (30분마다 새로), 환율: open.er-api.com (가계부와 같은 곳, 그날 기준)
 * - 이 폰에 마지막 조회 결과를 보관해서, 인터넷이 끊겨도 언제 것인지와 함께 보여줘요
 * - 누르면 자세히(도시·조회 시각·출처)
 */
export default function TripWeather({ trip, firstPoint }: Props) {
  // 저장해 둔 걸 먼저 보여줘요 (화면이 비지 않게). 여행이 바뀌면 부모가 key로 새로 만들어요
  const [saved, setSaved] = useState<Saved | null>(() =>
    typeof window === "undefined" ? null : readSaved(trip.id),
  );
  const [open, setOpen] = useState(false);
  const currency = tripCurrency(trip);

  const lat = trip.cityCenter?.lat ?? firstPoint?.lat;
  const lng = trip.cityCenter?.lng ?? firstPoint?.lng;
  const tripId = trip.id;
  const city = trip.city;

  useEffect(() => {
    let cancelled = false;
    const cached = readSaved(tripId);
    const fresh =
      cached &&
      Date.now() - new Date(cached.fetchedAt).getTime() < WEATHER_TTL_MS &&
      new Date(cached.fetchedAt).toLocaleDateString("sv") === todayYmd() &&
      (currency === "KRW" ? cached.rate === null : cached.rate?.currency === currency);
    if (fresh) return;

    (async () => {
      let point = lat !== undefined && lng !== undefined ? { lat, lng } : null;
      if (!point) point = await geocodeCity(city);
      const [weather, rate] = await Promise.all([
        point ? fetchCurrentWeather(point.lat, point.lng) : Promise.resolve(null),
        currency === "KRW" ? Promise.resolve(null) : fetchKrwRate(currency),
      ]);
      if (cancelled) return;
      // 못 받았으면 (인터넷 끊김 등) 보관한 걸 그대로 둬요
      if (!weather && !rate) return;
      const next: Saved = {
        v: 1,
        fetchedAt: new Date().toISOString(),
        weather: weather ?? cached?.weather ?? null,
        rate: rate ? { currency, krw: rate.krw, date: rate.date } : currency === "KRW" ? null : (cached?.rate ?? null),
      };
      setSaved(next);
      try {
        window.localStorage.setItem(cacheKey(tripId), JSON.stringify(next));
      } catch {
        // 저장 공간이 없어도 화면엔 보여줘요
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tripId, city, lat, lng, currency]);

  if (!saved?.weather && !saved?.rate) return null;
  const w = saved.weather ? weatherLabel(saved.weather.code, saved.weather.isDay) : null;
  const { name, unit } = findCurrency(currency);
  const rate = saved.rate;
  const perUnit = rate ? Math.round(rate.krw * unit) : null;
  const unitLabel = `${unit === 1 ? "1" : unit.toLocaleString("ko-KR")}${name}`;
  const fetchedYmd = saved.fetchedAt ? new Date(saved.fetchedAt).toLocaleDateString("sv") : todayYmd();
  // 기준일: 날씨는 조회한 날, 환율은 환율 기준일 (다르면 따로)
  const dateLabel =
    rate && rate.date !== fetchedYmd ? `날씨 ${md(fetchedYmd)} · 환율 ${md(rate.date)}` : `${md(fetchedYmd)} 기준`;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={`${city} 날씨${w ? ` ${w.text} ${saved.weather!.temp}도` : ""}${
          perUnit !== null ? `, 환율 ${unitLabel} ${perUnit}원` : ""
        }, ${dateLabel}. 자세히 보기`}
        className="flex min-h-11 flex-col items-end justify-center rounded-2xl px-2 text-right active:bg-sky-soft"
      >
        <span className="text-sm font-semibold whitespace-nowrap text-ink">
          {w && (
            <>
              <span aria-hidden>{w.icon}</span> {saved.weather!.temp}°
            </>
          )}
          {perUnit !== null && (
            <span className="ml-1.5 font-medium text-ink-muted">
              {unitLabel} {perUnit.toLocaleString("ko-KR")}원
            </span>
          )}
        </span>
        <span className="text-[11px] whitespace-nowrap text-ink-muted/80">{dateLabel}</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
          <div
            role="dialog"
            aria-label="날씨와 환율 자세히"
            className="absolute top-12 right-0 z-50 w-64 rounded-2xl border border-line bg-white p-4 text-sm shadow-lg"
          >
            {w && saved.weather && (
              <p className="font-semibold">
                {city} 지금 {w.icon} {w.text} {saved.weather.temp}°
              </p>
            )}
            {rate && perUnit !== null && (
              <p className="mt-1">
                {unitLabel} = {perUnit.toLocaleString("ko-KR")}원{" "}
                <span className="text-ink-muted">({md(rate.date)} 기준)</span>
              </p>
            )}
            <p className="mt-2 text-xs text-ink-muted">
              {md(fetchedYmd)} {hm(saved.fetchedAt)} 조회 · 30분마다 새로 받아요
            </p>
            <p className="mt-1 text-xs text-ink-muted/80">
              날씨: Open-Meteo.com{rate ? " · 환율: ExchangeRate-API" : ""}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
