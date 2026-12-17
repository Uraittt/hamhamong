"use client";

// 손님 공유 (2026-12-16 HM 님)
// 손님 = 함께 여행하지 않고 일정만 공유받는 사람. 가입·로그인 없이 링크(/guest/코드)로 열어요.
// - 멤버: 함께하기 화면에서 손님 링크를 켜고(만들기) 끄고(지우기) 보내요 → trip_guest_links 표
// - 손님: 링크를 열면 DB 함수 guest_trip(코드)로 일정만 받아서, 이 폰(브라우저)에 복사해 둬요.
//   그다음부터는 이 폰에 저장된 걸 열고, 고친 것도 이 폰에만 저장돼요. 우리 DB에는 아무것도 안 써요.
// (DB: supabase/migrations/12_손님공유.sql)

import { useSyncExternalStore } from "react";
import type { AppData } from "@/types/trip";
import { placeFromRow, tripFromRow, type PlaceRow, type TripRow } from "@/lib/db";
import { getSupabase } from "@/lib/supabase";
import { startGuestData } from "@/lib/storage";

const GUEST_ME = "guest"; // 손님 모드에서 "나" 자리에 넣는 값 (계정이 없어서)
const copyKey = (code: string) => `hamhamong:guest:${code}`; // 받은 일정 + 고친 것
const LAST_KEY = "hamhamong:guest:last"; // 마지막으로 연 손님 링크 코드
const COOKIE = "hamhamong_guest";
// 코드는 영문·숫자만 (주소에 이상한 글자가 들어오면 무시)
const isCode = (code: string | null | undefined): code is string => !!code && /^[0-9a-f]{16,64}$/i.test(code);

// ---------- 멤버 쪽: 손님 링크 켜기·끄기 ----------

export const guestUrl = (code: string) => `${window.location.origin}/guest/${code}`;

function db() {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");
  return sb;
}

/** 손님 링크 상태. ready=false 면 12_손님공유.sql 실행 전 (표가 없음) */
export type GuestLinkState = { ready: boolean; code: string | null };

export async function fetchGuestLink(tripId: string): Promise<GuestLinkState> {
  const { data, error } = await db().from("trip_guest_links").select("code").eq("trip_id", tripId).maybeSingle();
  if (error) {
    // 표가 아직 없으면(SQL 실행 전) PostgREST가 PGRST205 / 42P01 을 돌려줘요
    const code = (error as { code?: string }).code;
    if (code === "PGRST205" || code === "42P01") return { ready: false, code: null };
    throw error;
  }
  return { ready: true, code: (data as { code: string } | null)?.code ?? null };
}

/** 손님 링크 켜기: 새 코드를 만들어요 (이미 있으면 그걸 돌려줘요) */
export async function createGuestLink(tripId: string): Promise<string> {
  const { data, error } = await db()
    .from("trip_guest_links")
    .upsert({ trip_id: tripId }, { onConflict: "trip_id", ignoreDuplicates: true })
    .select("code");
  if (error) throw error;
  const made = (data as { code: string }[] | null)?.[0];
  if (made) return made.code;
  const again = await fetchGuestLink(tripId);
  if (!again.code) throw new Error("손님 링크를 만들지 못했어요");
  return again.code;
}

/** 손님 링크 끄기: 코드를 지워요. 다시 켜면 새 주소가 생겨요 */
export async function deleteGuestLink(tripId: string): Promise<void> {
  const { error } = await db().from("trip_guest_links").delete().eq("trip_id", tripId);
  if (error) throw error;
}

// ---------- 손님 쪽: 받은 일정 열기 ----------

// 지금 손님 모드로 보고 있는 링크 코드 (화면들이 지켜봐요)
let activeCode: string | null = null;
const listeners = new Set<() => void>();

/** 손님 모드면 그 링크 코드, 아니면 null */
export function useGuestCode(): string | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => {
        listeners.delete(l);
      };
    },
    () => activeCode,
    () => null,
  );
}

/**
 * 일정 화면 주소: 손님 모드면 /guest/코드, 아니면 /schedule (2026-12-17)
 * 손님 화면 주소에 코드를 남겨 두어야 주소를 다른 브라우저로 열어도 공유받은 일정이 열려요
 */
export function useScheduleHome(): string {
  const code = useGuestCode();
  return code ? `/guest/${code}` : "/schedule";
}

/** 이 폰에 저장해 둔 손님 일정 (없으면 null) */
export function readGuestCopy(code: string): AppData | null {
  try {
    const raw = window.localStorage.getItem(copyKey(code));
    if (!raw) return null;
    const data = JSON.parse(raw) as AppData;
    return data?.me === GUEST_ME && Array.isArray(data.trips) && data.trips.length > 0 ? data : null;
  } catch {
    return null;
  }
}

/** 서버에서 공유된 일정 받기. 링크가 없거나 꺼졌으면 null */
export async function fetchGuestTrip(code: string): Promise<AppData | null> {
  if (!isCode(code)) return null;
  const { data, error } = await db().rpc("guest_trip", { p_code: code });
  if (error) throw error;
  const got = data as { trip: TripRow; places: PlaceRow[] } | null;
  if (!got?.trip) return null;
  const trip = tripFromRow({ ...got.trip, exchange_rates: null, created_by: null });
  return {
    version: 1,
    me: GUEST_ME,
    currentTripId: trip.id,
    trips: [trip],
    places: (got.places ?? []).map(placeFromRow),
    checklist: [],
    expenses: [],
    members: [],
    bankAccounts: [],
    tripBankAccounts: [],
    bankReady: false,
    checks: [],
    checksReady: false,
    memosReady: true,
  };
}

/** 손님 모드 시작 (받은 일정 또는 이 폰에 저장된 일정으로) */
export function enterGuest(code: string, data: AppData) {
  startGuestData(copyKey(code), data);
  try {
    window.localStorage.setItem(LAST_KEY, code);
  } catch {
    // 무시
  }
  // 아이폰은 홈 화면 앱과 Safari가 저장 공간을 따로 써요. 쿠키는 홈 화면에 추가할 때 옮겨 주기도 해서(iOS 17.2+)
  // 홈 화면 앱이 처음 켜졌을 때 어느 링크였는지 알 수 있게 쿠키에도 적어 둬요 (1년)
  document.cookie = `${COOKIE}=${code}; path=/; max-age=31536000; SameSite=Lax`;
  activeCode = code;
  listeners.forEach((l) => l());
}

/** 마지막으로 연 손님 링크 코드 (이 폰에 저장된 것 → 쿠키 순서). 없으면 null */
export function rememberedGuestCode(): string | null {
  try {
    const last = window.localStorage.getItem(LAST_KEY);
    if (isCode(last)) return last;
  } catch {
    // 무시
  }
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`));
  return isCode(match?.[1]) ? match![1] : null;
}

/** 꺼졌거나 없는 링크면 기억을 지워요 (로그인 안 한 채 홈을 열 때 계속 그 링크로 가지 않게) */
export function forgetGuest(code: string) {
  try {
    if (window.localStorage.getItem(LAST_KEY) === code) window.localStorage.removeItem(LAST_KEY);
  } catch {
    // 무시
  }
  const match = document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=([^;]*)`));
  if (match?.[1] === code) document.cookie = `${COOKIE}=; path=/; max-age=0; SameSite=Lax`;
}
