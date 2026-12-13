// 날씨 받아오기: Open-Meteo (무료, 키 없음, 비상업 용도 — 햄하몽은 부부 둘이 쓰는 개인 앱)
// 보내는 정보는 도시 좌표(또는 도시 이름)뿐이에요.
// 데이터 출처 표시를 요청해서(CC BY 4.0) 날씨를 누르면 "날씨: Open-Meteo.com"을 보여줘요.

export const WEATHER_ATTRIBUTION_URL = "https://open-meteo.com/";

export type CurrentWeather = {
  temp: number; // 기온 (°C, 반올림)
  code: number; // WMO 날씨 코드
  isDay: boolean;
};

/** 지금 날씨 (그 도시 현지 기준). 실패하면 null */
export async function fetchCurrentWeather(lat: number, lng: number): Promise<CurrentWeather | null> {
  try {
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lng.toFixed(3)}` +
      `&current=temperature_2m,weather_code,is_day&timezone=auto`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = (await res.json()) as {
      current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
    };
    const c = json.current;
    if (c?.temperature_2m === undefined || c.weather_code === undefined) return null;
    return { temp: Math.round(c.temperature_2m), code: c.weather_code, isDay: c.is_day !== 0 };
  } catch {
    return null; // 인터넷이 안 되는 등
  }
}

/** 도시 이름 → 좌표 (목록에 없는 직접 입력 도시용). 실패하면 null */
export async function geocodeCity(name: string): Promise<{ lat: number; lng: number } | null> {
  try {
    const res = await fetch(
      `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=ko&format=json`,
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { results?: { latitude: number; longitude: number }[] };
    const r = json.results?.[0];
    return r ? { lat: r.latitude, lng: r.longitude } : null;
  } catch {
    return null;
  }
}

/** WMO 날씨 코드 → 그림과 한 단어 */
export function weatherLabel(code: number, isDay: boolean): { icon: string; text: string } {
  if (code === 0) return { icon: isDay ? "☀️" : "🌙", text: "맑음" };
  if (code <= 2) return { icon: isDay ? "🌤️" : "☁️", text: "구름 조금" };
  if (code === 3) return { icon: "☁️", text: "흐림" };
  if (code === 45 || code === 48) return { icon: "🌫️", text: "안개" };
  if (code >= 51 && code <= 57) return { icon: "🌦️", text: "이슬비" };
  if (code >= 61 && code <= 67) return { icon: "🌧️", text: "비" };
  if (code >= 71 && code <= 77) return { icon: "🌨️", text: "눈" };
  if (code >= 80 && code <= 82) return { icon: "🌦️", text: "소나기" };
  if (code === 85 || code === 86) return { icon: "❄️", text: "눈" };
  if (code >= 95) return { icon: "⛈️", text: "뇌우" };
  return { icon: "🌡️", text: "" };
}
