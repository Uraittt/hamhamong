"use client";

import { useState } from "react";
import { BANKS, OTHER_BANK, accountProblem, cleanAccountNumber } from "@/lib/bank";
import type { BankAccountInput } from "@/lib/storage";

const inputClass =
  "h-12 w-full rounded-2xl border border-line bg-white px-4 text-base text-ink outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft";
const primaryClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80 disabled:opacity-40";
const secondaryClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-soft text-base font-semibold text-sky-deep active:opacity-80";

type Props = {
  initial?: BankAccountInput;
  idPrefix: string; // 같은 화면에 두 개 있어도 라벨이 섞이지 않게
  onSave: (input: BankAccountInput) => void;
};

/**
 * 계좌 입력 → [확인] → "이 계좌가 맞나요?" 한 번 더 보여 주고 → [맞아요, 저장]
 * 예금주 조회는 하지 않아요 (무료 방법이 없어서). 대신 저장 전에 눈으로 한 번 더 확인해요.
 */
export default function BankAccountForm({ initial, idPrefix, onSave }: Props) {
  const initialIsListed = !initial || (BANKS as readonly string[]).includes(initial.bank);
  const [bankChoice, setBankChoice] = useState<string>(initial ? (initialIsListed ? initial.bank : OTHER_BANK) : "");
  const [otherBank, setOtherBank] = useState(initial && !initialIsListed ? initial.bank : "");
  const [number, setNumber] = useState(initial?.number ?? "");
  const [holder, setHolder] = useState(initial?.holder ?? "");
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState<BankAccountInput | null>(null);

  const bank = bankChoice === OTHER_BANK ? otherBank.trim() : bankChoice;

  function handleCheck(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = cleanAccountNumber(number);
    const problem = accountProblem(bank, cleaned, holder);
    setError(problem);
    if (problem) return;
    setNumber(cleaned);
    setConfirming({ bank, number: cleaned, holder: holder.trim() });
  }

  if (confirming) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-2xl border-2 border-sky-brand bg-sky-soft/60 px-4 py-4">
          <p className="text-sm font-semibold text-sky-deep">이 계좌가 맞나요?</p>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-base">
            <dt className="text-ink-muted">은행</dt>
            <dd className="font-bold">{confirming.bank}</dd>
            <dt className="text-ink-muted">계좌번호</dt>
            <dd className="font-bold tracking-wide break-all">{confirming.number}</dd>
            <dt className="text-ink-muted">예금주</dt>
            <dd className="font-bold">{confirming.holder}</dd>
          </dl>
        </div>
        <p className="text-sm leading-relaxed text-ink-muted">
          햄하몽은 예금주를 은행에 조회하지 않아요. 숫자 하나만 틀려도 돈이 다른 곳으로 갈 수 있으니 한 번 더 봐 주세요.
          보내는 사람의 은행 앱에서도 송금 전에 받는 사람 이름이 한 번 더 보여요.
        </p>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" onClick={() => setConfirming(null)} className={secondaryClass}>
            다시 고치기
          </button>
          <button type="button" onClick={() => onSave(confirming)} className={primaryClass}>
            맞아요, 저장
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleCheck} className="flex flex-col gap-4" noValidate>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">은행</span>
        <span className="relative">
          <select
            id={`${idPrefix}-bank`}
            value={bankChoice}
            onChange={(e) => {
              setBankChoice(e.target.value);
              setError("");
            }}
            className={`${inputClass} appearance-none pr-10 ${bankChoice === "" ? "text-ink-muted/60" : ""}`}
          >
            <option value="" disabled>
              은행 고르기
            </option>
            {BANKS.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
            <option value={OTHER_BANK}>기타 (직접 적기)</option>
          </select>
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="pointer-events-none absolute top-1/2 right-4 -translate-y-1/2 text-ink-muted"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      </label>
      {bankChoice === OTHER_BANK && (
        <label className="flex flex-col gap-2">
          <span className="text-sm font-semibold">은행 이름</span>
          <input
            value={otherBank}
            onChange={(e) => {
              setOtherBank(e.target.value);
              setError("");
            }}
            maxLength={30}
            placeholder="예: 저축은행 이름"
            className={inputClass}
          />
        </label>
      )}
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">계좌번호</span>
        <input
          value={number}
          onChange={(e) => {
            setNumber(e.target.value);
            setError("");
          }}
          inputMode="numeric"
          autoComplete="off"
          maxLength={40}
          placeholder="숫자만 또는 - 넣어서"
          className={`${inputClass} tracking-wide`}
        />
      </label>
      <label className="flex flex-col gap-2">
        <span className="text-sm font-semibold">예금주</span>
        <input
          value={holder}
          onChange={(e) => {
            setHolder(e.target.value);
            setError("");
          }}
          autoComplete="name"
          maxLength={30}
          placeholder="통장에 적힌 이름"
          className={inputClass}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm font-medium text-red-500">
          {error}
        </p>
      )}
      <button type="submit" className={primaryClass}>
        확인
      </button>
    </form>
  );
}
