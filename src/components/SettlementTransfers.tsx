"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import AccountText from "@/components/AccountText";
import ReceiveAccountSheet from "@/components/ReceiveAccountSheet";
import { copyToClipboard, transferCopyText } from "@/lib/bank";
import { formatMoney, type Transfer } from "@/lib/money";
import { getMyTripBankAccount, receivingAccount } from "@/lib/storage";
import type { AppData } from "@/types/trip";

type Props = {
  data: AppData;
  tripId: string;
  transfers: Transfer[];
  label: (key: string) => string;
};

/**
 * 정산 카드의 "누가 누구에게 얼마" 목록.
 * 받는 사람의 계좌가 있으면 [복사] 버튼으로 "은행 계좌번호 (예금주) 금액"을 한 번에 복사해요.
 * 내가 받을 차례면 아래에 "받을 계좌 [변경]"이 보여요.
 */
export default function SettlementTransfers({ data, tripId, transfers, label }: Props) {
  const [copied, setCopied] = useState(""); // 방금 복사한 줄
  const [failed, setFailed] = useState(""); // 복사를 못 한 줄 → 문구를 길게 눌러 복사하게 보여 줘요
  const [sheetOpen, setSheetOpen] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const showAccounts = data.bankReady;
  const iReceive = transfers.some((t) => t.to === data.me);
  const myAccount = receivingAccount(data, tripId, data.me);
  const myIsTripOnly = !!getMyTripBankAccount(data, tripId);

  async function handleCopy(key: string, text: string) {
    const ok = await copyToClipboard(text);
    if (timer.current) clearTimeout(timer.current);
    if (ok) {
      setFailed("");
      setCopied(key);
      timer.current = setTimeout(() => setCopied(""), 2000);
    } else {
      setCopied("");
      setFailed(key);
    }
  }

  return (
    <>
      <ul className="mt-1 flex flex-col">
        {transfers.map((t) => {
          const key = `${t.from}-${t.to}`;
          const account = showAccounts ? receivingAccount(data, tripId, t.to) : undefined;
          const copyText = account ? transferCopyText(account, t.amount) : "";
          return (
            <li key={key} className="border-b border-line py-2 last:border-b-0">
              <p className="text-lg font-bold">
                {label(t.from)} → {label(t.to)} <span className="text-sky-deep">{formatMoney(t.amount, "KRW")}</span>
              </p>
              {showAccounts &&
                (account ? (
                  <div className="mt-1 flex items-center gap-2">
                    <p className="min-w-0 flex-1 text-sm text-ink-muted">
                      <AccountText account={account} />
                    </p>
                    <button
                      type="button"
                      onClick={() => handleCopy(key, copyText)}
                      aria-label={`${label(t.to)} 계좌와 금액 복사`}
                      className={`flex h-11 shrink-0 items-center gap-1 rounded-full px-4 text-sm font-semibold active:opacity-80 ${
                        copied === key ? "bg-sky-deep text-white" : "bg-sky-soft text-sky-deep"
                      }`}
                    >
                      {copied === key ? "복사했어요 ✓" : "복사"}
                    </button>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-ink-muted">
                    {t.to === data.me ? (
                      <>
                        받을 계좌를{" "}
                        <Link href="/account/bank" className="font-semibold text-sky-deep underline">
                          등록
                        </Link>
                        하면 [복사] 버튼이 생겨요.
                      </>
                    ) : (
                      `${label(t.to)} 님은 아직 계좌 등록 전이에요.`
                    )}
                  </p>
                ))}
              {failed === key && (
                <p role="alert" className="mt-1 rounded-xl bg-cloud px-3 py-2 text-sm select-all">
                  복사하지 못했어요. 길게 눌러 복사해 주세요: {copyText}
                </p>
              )}
            </li>
          );
        })}
        <li className="pt-2 text-sm text-ink-muted">이대로 보내면 정산 끝!</li>
      </ul>

      {showAccounts && iReceive && (
        <div className="mt-3 flex items-center gap-2 rounded-2xl bg-sky-soft/60 px-4 py-2">
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">내가 받을 계좌{myIsTripOnly ? " (이 여행만)" : ""}</span>
            <br />
            <span className="text-ink-muted">{myAccount ? <AccountText account={myAccount} /> : "아직 없어요"}</span>
          </p>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="flex h-11 shrink-0 items-center rounded-full bg-white px-4 text-sm font-semibold text-sky-deep active:opacity-80"
          >
            변경
          </button>
        </div>
      )}

      {sheetOpen && <ReceiveAccountSheet tripId={tripId} onClose={() => setSheetOpen(false)} />}
    </>
  );
}
