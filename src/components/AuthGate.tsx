"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import BottomTabBar from "@/components/BottomTabBar";
import AiChatButton from "@/components/ai/AiChatButton";
import LoginScreen from "@/components/auth/LoginScreen";
import NameScreen from "@/components/auth/NameScreen";
import AuthMessage from "@/components/auth/AuthMessage";
import OfflineBanner from "@/components/OfflineBanner";
import SaveErrorToast from "@/components/SaveErrorToast";
import GuestTools from "@/components/guest/GuestTools";
import { AuthContext, fetchDisplayName } from "@/lib/auth";
import { rememberedGuestCode, useGuestCode } from "@/lib/guest";
import { isGuestMode, loadAppDataOrCache, refreshAppData, resetAppData } from "@/lib/storage";
import { getSupabase } from "@/lib/supabase";

// 불러온 프로필(화면 이름). 아직 못 불러왔으면 null
type Profile =
  | { status: "ready"; userId: string; displayName: string }
  | { status: "error"; userId: string };

// 내 화면 이름을 이 폰에 기억 (인터넷 없이 열 때 씀)
const nameKey = (uid: string) => `hamhamong:name:${uid}`;
function rememberName(uid: string, name: string) {
  try {
    window.localStorage.setItem(nameKey(uid), name);
  } catch {
    // 무시
  }
}
function savedName(uid: string): string | null {
  try {
    return window.localStorage.getItem(nameKey(uid));
  } catch {
    return null;
  }
}

// 지금 주소를 Gate에 알려주는 작은 조각 (Suspense 안에서 써야 빌드 때 미리 만들기가 막히지 않아요)
function PathWatcher({ onChange }: { onChange: (path: string) => void }) {
  const path = usePathname();
  useEffect(() => onChange(path), [path, onChange]);
  return null;
}

/**
 * 로그인 문지기.
 * 로그인 안 했으면 로그인 화면, 이름이 없으면 이름 정하기 화면,
 * 둘 다 되어 있으면 원래 화면 + 하단 탭을 보여줘요.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const [pathname, setPathname] = useState("");
  return (
    <>
      <Suspense>
        <PathWatcher onChange={setPathname} />
      </Suspense>
      <Gate pathname={pathname}>{children}</Gate>
    </>
  );
}

function Gate({ children, pathname }: { children: React.ReactNode; pathname: string }) {
  const supabase = getSupabase();
  // undefined = 아직 확인 중, null = 로그인 안 함
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [retry, setRetry] = useState(0);

  // 손님 모드(2026-12-16): 로그인 없이 공유받은 일정만 봐요. 손님 링크 화면과 일정 화면만 열려요
  // 주소(pathname)는 PathWatcher가 알려줘요 (usePathname을 여기서 바로 쓰면 빌드 때 미리 만들기가 막혀요)
  const guestCode = useGuestCode();
  const guestPath = pathname.startsWith("/guest/");
  const guestAllowed = guestPath || pathname === "/schedule" || pathname.startsWith("/schedule/");
  const showGuest = guestPath || (guestCode !== null && guestAllowed);

  // 손님이 다른 화면(여행 목록 등)으로 가려 하면 새로 열기 → 로그인 안 했으면 다시 손님 일정으로
  useEffect(() => {
    if (guestCode && !guestAllowed) window.location.assign(pathname);
  }, [guestCode, guestAllowed, pathname]);

  // 손님이 홈 화면에 추가할 때 아이콘이 그 손님 링크를 열도록 앱 정보(manifest) 주소를 바꿔 둬요
  // Next.js가 화면을 옮길 때 <head>를 다시 그려 원래 주소로 돌려놓을 수 있어서, 바뀔 때마다 다시 고쳐요
  useEffect(() => {
    if (!guestCode) return;
    const href = `/guest/${guestCode}/manifest.webmanifest`;
    const fix = () => {
      document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]').forEach((link) => {
        if (link.getAttribute("href") !== href) link.setAttribute("href", href);
      });
    };
    fix();
    const observer = new MutationObserver(fix);
    observer.observe(document.head, { childList: true, subtree: true, attributes: true, attributeFilter: ["href"] });
    return () => observer.disconnect();
  }, [guestCode]);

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
    // 인터넷이 없다고 알려지면 기다리지 않고 기억해 둔 이름으로 (아래 catch로)
    const offlineName = !navigator.onLine ? savedName(userId) : null;
    (offlineName ? Promise.reject(new Error("offline")) : fetchDisplayName(userId))
      .then((displayName) => {
        if (displayName) rememberName(userId, displayName);
        if (!cancelled) setProfile({ status: "ready", userId, displayName });
      })
      .catch(() => {
        if (cancelled) return;
        // 인터넷이 끊겼으면 이 폰에 기억해 둔 이름으로 열기
        const saved = savedName(userId);
        setProfile(saved ? { status: "ready", userId, displayName: saved } : { status: "error", userId });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, retry]);

  // 로그인한 사람의 여행·일정·준비물·가계부 불러오기 (로그아웃하면 비우기)
  const [dataStatus, setDataStatus] = useState<{ userId: string; ok: boolean } | null>(null);
  const [dataRetry, setDataRetry] = useState(0);
  useEffect(() => {
    if (!userId) {
      resetAppData(); // 손님 모드면 아무것도 안 해요
      return;
    }
    if (isGuestMode()) return; // 손님 모드 중에는 로그인한 사람 데이터를 불러오지 않아요
    let cancelled = false;
    // 인터넷이 없으면 이 폰에 보관한 마지막 내용으로 열어요
    loadAppDataOrCache(userId)
      .then(() => {
        if (!cancelled) setDataStatus({ userId, ok: true });
      })
      .catch(() => {
        if (!cancelled) setDataStatus({ userId, ok: false });
      });
    return () => {
      cancelled = true;
    };
  }, [userId, dataRetry, guestCode]);

  // 로그인 안 한 채 홈(/)이나 일정 화면을 열었는데, 이 폰에서 손님 링크를 연 적이 있으면 그 일정으로
  // (손님이 홈 화면 앱을 열거나 새로고침한 경우. 로그인 화면은 보여주지 않아요)
  const guestHome = pathname === "/" || pathname === "/schedule" || pathname.startsWith("/schedule/");
  const guestRedirect =
    session === null && !showGuest && !guestCode && guestHome && typeof window !== "undefined"
      ? rememberedGuestCode()
      : null;
  useEffect(() => {
    if (guestRedirect) window.location.replace(`/guest/${guestRedirect}`);
  }, [guestRedirect]);

  // 다른 앱에 갔다가 돌아오면, 다른 기기(하영 님 폰 등)에서 고친 내용을 받아오기
  useEffect(() => {
    if (!userId) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") refreshAppData();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [userId]);

  if (showGuest && supabase) {
    return (
      <>
        {children}
        {guestCode && pathname === "/schedule" && <GuestTools code={guestCode} />}
        <SaveErrorToast />
      </>
    );
  }

  if (!supabase) {
    return (
      <AuthMessage
        title="연결 설정이 필요해요"
        description=".env.local에 NEXT_PUBLIC_SUPABASE_URL과 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY를 넣고 다시 실행해 주세요. (docs/Supabase설정안내.md 5번)"
      />
    );
  }

  if (session === undefined) return <AuthMessage title="불러오는 중…" />;
  if (session === null) {
    return guestRedirect ? <AuthMessage title="일정을 불러오는 중…" /> : <LoginScreen />;
  }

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
        onSaved={(displayName) => {
          rememberName(session.user.id, displayName);
          setProfile({ status: "ready", userId: session.user.id, displayName });
        }}
      />
    );
  }

  if (!dataStatus || dataStatus.userId !== session.user.id) {
    return <AuthMessage title="여행을 불러오는 중…" />;
  }
  if (!dataStatus.ok) {
    return (
      <AuthMessage
        title="여행을 불러오지 못했어요"
        description="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
        actionLabel="다시 시도"
        onAction={() => {
          setDataStatus(null);
          setDataRetry((n) => n + 1);
        }}
      />
    );
  }

  return (
    <AuthContext.Provider value={{ user: session.user, displayName: profile.displayName }}>
      <OfflineBanner />
      {children}
      <AiChatButton />
      <SaveErrorToast />
      <Suspense>
        <BottomTabBar />
      </Suspense>
    </AuthContext.Provider>
  );
}
