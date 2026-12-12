"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import AccountText from "@/components/AccountText";
import BankAccountForm from "@/components/BankAccountForm";
import { canEdit, getMyBankAccount, getMyTripBankAccount, setMyTripBankAccount, useAppData } from "@/lib/storage";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";

type Props = { tripId: string; onClose: () => void };

/**
 * 가계부 정산 → 받을 계좌 [변경]
 * 등록한 계좌(기본) 또는 이 여행에서만 쓸 계좌(직접 입력) 중에 골라요.
 */
export default function ReceiveAccountSheet({ tripId, onClose }: Props) {
  // 팝업이 떠 있는 동안 뒤 화면이 움직이지 않게
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  const data = useAppData();
  const tripAccount = data ? getMyTripBankAccount(data, tripId) : undefined;
  const [choice, setChoice] = useState<"default" | "custom">(tripAccount ? "custom" : "default");
  if (!data) return null;
  const myAccount = getMyBankAccount(data);

  function useDefault() {
    if (!canEdit()) return;
    if (tripAccount) setMyTripBankAccount(tripId, null);
    onClose();
  }

  const optionClass = (on: boolean) =>
    `flex min-h-14 w-full items-start gap-3 rounded-2xl border-2 px-4 py-3 text-left ${
      on ? "border-sky-brand bg-sky-soft/50" : "border-line bg-white"
    }`;
  const dot = (on: boolean) => (
    <span
      aria-hidden
      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? "border-sky-deep" : "border-line"}`}
    >
      {on && <span className="h-2.5 w-2.5 rounded-full bg-sky-deep" />}
    </span>
  );

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="받을 계좌 고르기">
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[90dvh] max-w-[480px] flex-col rounded-t-3xl bg-white shadow-2xl">
        <div className="flex items-center border-b border-line px-5 pt-3 pb-3">
          <h2 className="text-lg font-bold">이 여행에서 받을 계좌</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-3 ml-auto flex h-11 w-11 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden
            >
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        <div className="flex flex-col gap-3 overflow-y-auto overscroll-contain px-5 pt-4 pb-[calc(20px+env(safe-area-inset-bottom))]">
          <div role="radiogroup" aria-label="받을 계좌" className="flex flex-col gap-3">
            <button
              type="button"
              role="radio"
              aria-checked={choice === "default"}
              onClick={() => setChoice("default")}
              className={optionClass(choice === "default")}
            >
              {dot(choice === "default")}
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">등록한 계좌</span>
                <span className="mt-0.5 block text-sm text-ink-muted">
                  {myAccount ? <AccountText account={myAccount} /> : "아직 등록한 계좌가 없어요"}
                </span>
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={choice === "custom"}
              onClick={() => setChoice("custom")}
              className={optionClass(choice === "custom")}
            >
              {dot(choice === "custom")}
              <span className="min-w-0 flex-1">
                <span className="block text-base font-semibold">직접 입력</span>
                <span className="mt-0.5 block text-sm text-ink-muted">
                  {tripAccount ? <AccountText account={tripAccount} /> : "이 여행에서만 다른 계좌로 받아요"}
                </span>
              </span>
            </button>
          </div>

          {choice === "default" ? (
            myAccount ? (
              <button
                type="button"
                onClick={useDefault}
                className="mt-2 flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80"
              >
                등록한 계좌로 받기
              </button>
            ) : (
              <Link
                href="/account/bank"
                className="mt-2 flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80"
              >
                정산 계좌 등록하러 가기
              </Link>
            )
          ) : (
            <div className="mt-2">
              <BankAccountForm
                idPrefix="trip"
                initial={tripAccount}
                onSave={(input) => {
                  if (!canEdit()) return;
                  setMyTripBankAccount(tripId, input);
                  onClose();
                }}
              />
            </div>
          )}
          <p className="text-xs leading-relaxed text-ink-muted">
            🔒 직접 입력한 계좌는 이 여행 멤버만 볼 수 있고, 고칠 수 있는 사람은 나뿐이에요.
          </p>
        </div>
      </div>
    </div>
  );
}
