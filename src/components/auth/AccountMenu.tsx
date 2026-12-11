"use client";

import Link from "next/link";
import { useState } from "react";
import { authErrorMessage, signOut, useAuth } from "@/lib/auth";
import { clearOfflineCache } from "@/lib/storage";

/** 여행 탭 위쪽 오른쪽: 내 이름 버튼 → 펼치면 로그인한 이메일, [정산 계좌], [로그아웃] */
export default function AccountMenu() {
  const { user, displayName } = useAuth();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  async function handleSignOut() {
    setError("");
    try {
      // 이 폰에 보관한 여행 내용도 지워요 (다른 사람이 이 폰으로 로그인할 수도 있으니)
      clearOfflineCache(user.id);
      await signOut();
      // 로그아웃되면 AuthGate가 알아채고 로그인 화면으로 바꿔요
    } catch (e) {
      setError(authErrorMessage(e));
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-11 items-center gap-2 rounded-full bg-white/80 pr-4 pl-1.5 text-[15px] font-semibold text-ink shadow-[0_2px_8px_rgba(24,119,192,0.08)] active:bg-sky-soft"
      >
        <span
          aria-hidden
          className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-deep text-sm font-bold text-white"
        >
          {displayName.slice(0, 1)}
        </span>
        {displayName}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" aria-hidden onClick={() => setOpen(false)} />
          <div
            role="menu"
            className="absolute top-12 right-0 z-50 w-56 overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-lg"
          >
            <p className="px-4 pt-2 pb-1 text-xs text-ink-muted">로그인한 이메일</p>
            <p className="truncate px-4 pb-2 text-sm font-medium">{user.email}</p>
            <div className="border-t border-line" />
            <Link
              href="/account/bank"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex h-11 w-full items-center gap-2 px-4 text-base text-ink active:bg-sky-soft"
            >
              <span aria-hidden>🏦</span>
              정산 계좌
            </Link>
            <div className="border-t border-line" />
            <button
              type="button"
              role="menuitem"
              onClick={handleSignOut}
              className="flex h-11 w-full items-center px-4 text-base text-red-500 active:bg-red-50"
            >
              로그아웃
            </button>
            {error && (
              <p role="alert" className="px-4 pb-2 text-sm text-red-500">
                {error}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
