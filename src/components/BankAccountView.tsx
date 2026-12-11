"use client";

import { useState } from "react";
import AccountText from "@/components/AccountText";
import BankAccountForm from "@/components/BankAccountForm";
import { canEdit, deleteMyBankAccount, getMyBankAccount, saveMyBankAccount, useAppData } from "@/lib/storage";

const cardClass = "rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgba(24,119,192,0.06)]";

/** 정산 계좌 화면: 내 기본 계좌 보기·등록·고치기·지우기 */
export default function BankAccountView() {
  const data = useAppData();
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");

  if (!data) return null;
  const account = getMyBankAccount(data);

  const scope = (
    <p className="text-sm leading-relaxed text-ink-muted">
      🔒 이 계좌는 <strong className="font-semibold text-ink">나와 같은 여행에 있는 사람만</strong> 볼 수 있어요. 정산할
      때 보내는 사람이 [복사] 버튼으로 계좌와 금액을 한 번에 복사해요.
    </p>
  );

  if (!data.bankReady) {
    return (
      <section className={`${cardClass} flex flex-col gap-2`}>
        <p className="text-lg font-bold">아직 준비 중이에요</p>
        <p className="text-sm leading-relaxed text-ink-muted">
          정산 계좌를 저장할 곳을 만드는 중이에요. 준비가 끝나면 여기서 바로 등록할 수 있어요.
        </p>
      </section>
    );
  }

  if (account && !editing) {
    return (
      <div className="flex flex-col gap-4">
        <section aria-label="내 정산 계좌" className={cardClass}>
          <p className="text-sm font-semibold text-ink-muted">내 정산 계좌</p>
          <p className="mt-1 text-lg font-bold">
            <AccountText account={account} />
          </p>
          {message && (
            <p role="status" className="mt-2 text-sm font-medium text-sky-deep">
              {message}
            </p>
          )}
          <div className="mt-4 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                if (!canEdit()) return;
                setMessage("");
                setEditing(true);
              }}
              className="flex h-12 items-center justify-center rounded-2xl bg-sky-soft text-base font-semibold text-sky-deep active:opacity-80"
            >
              고치기
            </button>
            <button
              type="button"
              onClick={() => {
                if (canEdit() && window.confirm("정산 계좌를 지울까요?")) {
                  deleteMyBankAccount();
                  setMessage("");
                }
              }}
              className="flex h-12 items-center justify-center rounded-2xl border border-line text-base font-semibold text-red-500 active:bg-red-50"
            >
              지우기
            </button>
          </div>
        </section>
        {scope}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <section aria-label={account ? "정산 계좌 고치기" : "정산 계좌 등록"} className={cardClass}>
        <p className="mb-4 text-sm leading-relaxed text-ink-muted">
          {account ? "바꿀 내용을 적고 [확인]을 눌러 주세요." : "정산할 때 돈을 받을 계좌를 등록해요."}
        </p>
        <BankAccountForm
          idPrefix="my"
          initial={account}
          onSave={(input) => {
            if (!canEdit()) return;
            saveMyBankAccount(input);
            setEditing(false);
            setMessage("저장했어요.");
          }}
        />
        {account && (
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="mt-3 flex h-11 w-full items-center justify-center text-base text-ink-muted"
          >
            취소
          </button>
        )}
      </section>
      {scope}
    </div>
  );
}
