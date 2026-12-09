"use client";

import { createContext, useContext } from "react";
import type { AuthError, User } from "@supabase/supabase-js";
import { getSupabase } from "@/lib/supabase";

/** 로그인 상태 (AuthGate가 채워서 화면들에 나눠 줘요) */
export type AuthState = {
  user: User;
  displayName: string; // 화면에 보일 이름 (예: 하영)
};

export const AuthContext = createContext<AuthState | null>(null);

/** 지금 로그인한 사람. AuthGate 안쪽 화면에서만 써요 */
export function useAuth(): AuthState {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error("useAuth는 AuthGate 안에서만 쓸 수 있어요");
  return auth;
}

function client() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("Supabase 키가 설정되지 않았어요");
  return supabase;
}

/** Supabase 오류를 사람이 읽을 수 있는 한국어로 */
export function authErrorMessage(error: unknown): string {
  const e = error as Partial<AuthError> | null;
  switch (e?.code) {
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "코드를 너무 자주 요청했어요. 잠시 뒤에 다시 해 주세요.";
    case "email_address_invalid":
      return "이메일 주소를 다시 확인해 주세요.";
    case "otp_expired":
      return "코드가 틀렸거나 시간이 지났어요. 다시 확인하거나 새 코드를 받아 주세요.";
  }
  if (e?.status === 429) return "요청이 너무 많아요. 잠시 뒤에 다시 해 주세요.";
  if (typeof navigator !== "undefined" && !navigator.onLine) return "인터넷 연결을 확인해 주세요.";
  return "문제가 생겼어요. 잠시 뒤에 다시 해 주세요.";
}

/** 이메일로 로그인 코드 보내기 (처음 쓰는 이메일이면 자동으로 가입) */
export async function sendLoginCode(email: string) {
  const { error } = await client().auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true },
  });
  if (error) throw error;
}

/** 메일로 받은 코드 확인 → 맞으면 로그인 완료 */
export async function verifyLoginCode(email: string, code: string) {
  const { error } = await client().auth.verifyOtp({ email, token: code, type: "email" });
  if (error) throw error;
}

/** 내 프로필의 화면 이름 읽기 (없으면 빈 글자) */
export async function fetchDisplayName(userId: string): Promise<string> {
  const { data, error } = await client()
    .from("profiles")
    .select("display_name")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return data?.display_name ?? "";
}

/** 화면 이름 저장 */
export async function saveDisplayName(userId: string, name: string) {
  const { error } = await client()
    .from("profiles")
    .upsert({ id: userId, display_name: name.trim() });
  if (error) throw error;
}

/** 로그아웃 (이 폰에서만) */
export async function signOut() {
  const { error } = await client().auth.signOut({ scope: "local" });
  if (error) throw error;
}
