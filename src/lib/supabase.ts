"use client";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Supabase(온라인 저장소) 연결. 주소와 공개 키는 .env.local / Vercel 환경 변수에서 읽어요.
// 공개 키(publishable key)는 브라우저에 보여도 괜찮은 키예요. 실제 보호는 DB의 보안 규칙(RLS)이 맡아요.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

/** Supabase 연결 하나를 만들어 두고 계속 같이 써요. 키가 없으면 null */
export function getSupabase(): SupabaseClient | null {
  if (!url || !key) return null;
  if (!client) client = createClient(url, key);
  return client;
}
