"use client";

import { Suspense, useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import BottomTabBar from "@/components/BottomTabBar";
import LoginScreen from "@/components/auth/LoginScreen";
import NameScreen from "@/components/auth/NameScreen";
import AuthMessage from "@/components/auth/AuthMessage";
import { AuthContext, fetchDisplayName } from "@/lib/auth";
import { getSupabase } from "@/lib/supabase";

// 불러온 프로필(화면 이름). 아직 못 불러왔으면 null
type Profile =
  | { status: "ready"; userId: string; displayName: string }
  | { status: "error"; userId: string };

/**
 * 로그인 문지기.
 * 로그인 안 했으면 로그인 화면, 이름이 없으면 이름 정하기 화면,
 * 둘 다 되어 있으면 원래 화면 + 하단 탭을 보여줘요.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const supabase = getSupabase();
  // undefined = 아직 확인 중, null = 로그인 안 함
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [retry, setRetry] = useState(0);

  // 로그인 상태 지켜보기 (폰에 저장된 로그인 정보도 여기서 불러와요)
  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  const userId = session?.user.id;

  // 로그인한 사람이 바뀌면 그 사람의 화면 이름 불러오기
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchDisplayName(userId)
      .then((displayName) => {
        if (!cancelled) setProfile({ status: "ready", userId, displayName });
      })
      .catch(() => {
        if (!cancelled) setProfile({ status: "error", userId });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, retry]);

  if (!supabase) {
    return (
      <AuthMessage
        title="연결 설정이 필요해요"
        description=".env.local에 NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY를 넣고 다시 실행해 주세요. (docs/Supabase설정안내.md 5번)"
      />
    );
  }

  if (session === undefined) return <AuthMessage title="불러오는 중…" />;
  if (session === null) return <LoginScreen />;

  // 아직 못 불러왔거나, 방금 다른 사람으로 로그인해서 이전 사람의 프로필이 남아 있으면 기다리기
  if (!profile || profile.userId !== session.user.id) {
    return <AuthMessage title="불러오는 중…" />;
  }
  if (profile.status === "error") {
    return (
      <AuthMessage
        title="정보를 불러오지 못했어요"
        description="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
        actionLabel="다시 시도"
        onAction={() => {
          setProfile(null);
          setRetry((n) => n + 1);
        }}
      />
    );
  }
  if (profile.displayName === "") {
    return (
      <NameScreen
        userId={session.user.id}
        onSaved={(displayName) =>
          setProfile({ status: "ready", userId: session.user.id, displayName })
        }
      />
    );
  }

  return (
    <AuthContext.Provider value={{ user: session.user, displayName: profile.displayName }}>
      {children}
      <Suspense>
        <BottomTabBar />
      </Suspense>
    </AuthContext.Provider>
  );
}
