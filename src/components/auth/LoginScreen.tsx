"use client";

import { useEffect, useState } from "react";
import AuthLayout, { authButtonClass, authInputClass } from "@/components/auth/AuthLayout";
import { authErrorMessage, sendLoginCode, verifyLoginCode } from "@/lib/auth";

// 같은 이메일로 코드를 다시 받으려면 60초 기다려야 해요 (Supabase 기본 제한)
const RESEND_SECONDS = 60;

/** 로그인: ① 이메일 입력 → ② 메일로 받은 코드 입력 */
export default function LoginScreen() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [waitUntil, setWaitUntil] = useState(0); // 다시 보내기가 가능해지는 시각
  const [now, setNow] = useState(() => Date.now());

  // 다시 보내기 남은 초를 1초마다 갱신
  useEffect(() => {
    if (waitUntil <= Date.now()) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [waitUntil]);
  const secondsLeft = Math.max(0, Math.ceil((waitUntil - now) / 1000));

  async function requestCode() {
    setBusy(true);
    setError("");
    try {
      await sendLoginCode(email.trim());
      setStep("code");
      setCode("");
      setNow(Date.now());
      setWaitUntil(Date.now() + RESEND_SECONDS * 1000);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  async function submitCode(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await verifyLoginCode(email.trim(), code);
      // 성공하면 AuthGate가 로그인을 알아채고 다음 화면으로 넘겨요
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(false);
    }
  }

  if (step === "email") {
    return (
      <AuthLayout title="로그인" description="이메일로 로그인 코드를 보내 드려요. 처음이면 자동으로 가입돼요.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            requestCode();
          }}
          className="flex flex-col gap-3"
        >
          <label className="flex flex-col gap-2">
            <span className="text-sm font-semibold">이메일</span>
            <input
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className={authInputClass}
            />
          </label>
          {error && (
            <p role="alert" className="text-sm font-medium text-red-500">
              {error}
            </p>
          )}
          <button type="submit" disabled={busy || email.trim() === ""} className={`mt-2 ${authButtonClass}`}>
            {busy ? "보내는 중…" : "코드 받기"}
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="코드 입력"
      description={
        <>
          <strong className="font-semibold text-ink">{email.trim()}</strong>(으)로 보낸 숫자 코드를 입력해 주세요.
          메일이 안 보이면 스팸함도 확인해 주세요.
        </>
      }
    >
      <form onSubmit={submitCode} className="flex flex-col gap-3">
        <input
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={8}
          required
          autoFocus
          aria-label="로그인 코드"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          placeholder="123456"
          className={`${authInputClass} text-center text-2xl font-bold tracking-[0.3em]`}
        />
        {error && (
          <p role="alert" className="text-sm font-medium text-red-500">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || code.length < 6} className={`mt-2 ${authButtonClass}`}>
          {busy ? "확인 중…" : "로그인"}
        </button>
      </form>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          disabled={busy || secondsLeft > 0}
          onClick={requestCode}
          className="h-11 flex-1 rounded-2xl text-[15px] font-semibold text-sky-deep active:bg-sky-soft disabled:text-ink-muted/60"
        >
          {secondsLeft > 0 ? `다시 보내기 (${secondsLeft}초)` : "다시 보내기"}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            setStep("email");
            setError("");
          }}
          className="h-11 flex-1 rounded-2xl text-[15px] font-semibold text-ink-muted active:bg-sky-soft"
        >
          이메일 바꾸기
        </button>
      </div>
    </AuthLayout>
  );
}
