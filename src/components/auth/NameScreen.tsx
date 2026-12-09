"use client";

import { useState } from "react";
import AuthLayout, { authButtonClass, authInputClass } from "@/components/auth/AuthLayout";
import { authErrorMessage, saveDisplayName } from "@/lib/auth";

const MAX_LENGTH = 10;

/** 처음 로그인했을 때 한 번: 화면에 보일 이름 정하기 */
export default function NameScreen({
  userId,
  onSaved,
}: {
  userId: string;
  onSaved: (displayName: string) => void;
}) {
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (trimmed === "") return;
    setBusy(true);
    setError("");
    try {
      await saveDisplayName(userId, trimmed);
      onSaved(trimmed);
    } catch (err) {
      setError(authErrorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="이름을 정해 주세요"
      description="함께 여행하는 사람에게 이 이름으로 보여요. 가계부의 '낸 사람'에도 쓰여요."
    >
      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">이름</span>
          <input
            type="text"
            autoComplete="nickname"
            required
            autoFocus
            maxLength={MAX_LENGTH}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="예: 하영"
            className={authInputClass}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm font-medium text-red-500">
            {error}
          </p>
        )}
        <button type="submit" disabled={busy || name.trim() === ""} className={`mt-2 ${authButtonClass}`}>
          {busy ? "저장 중…" : "시작하기"}
        </button>
      </form>
    </AuthLayout>
  );
}
