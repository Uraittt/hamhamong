import type { BankAccount } from "@/types/trip";

/** 계좌 한 줄. 줄이 넘쳐도 계좌번호는 중간에서 끊기지 않게 */
export default function AccountText({ account }: { account: Pick<BankAccount, "bank" | "number" | "holder"> }) {
  return (
    <>
      {account.bank} <span className="whitespace-nowrap">{account.number}</span> ({account.holder})
    </>
  );
}
