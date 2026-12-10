"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ExchangeRate, Expense } from "@/types/trip";
import CardMenu from "@/components/CardMenu";
import { EXPENSE_ICONS } from "@/components/ExpenseForm";
import { canEdit, deleteExpense } from "@/lib/storage";
import { formatMoney, toKrw } from "@/lib/money";
import { useLongPress } from "@/lib/useLongPress";

// 가계부 지출 한 줄: 탭하면 수정, ⋮/길게 누르기로 메뉴
export default function ExpenseRow({
  expense,
  rates,
  payerLabel,
  splitLabel,
}: {
  expense: Expense;
  rates: Record<string, ExchangeRate> | undefined;
  payerLabel: string; // 낸 사람 이름 (예: 나, 하영)
  splitLabel: string; // 누구 몫 짧게 (예: 모두, 나만, 3명)
}) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const editHref = `/budget/${expense.id}/edit`;
  const press = useLongPress(
    () => setMenuOpen(true),
    () => router.push(editHref),
  );
  const krw = expense.currency === "KRW" ? null : toKrw(expense.amount, expense.currency, rates);

  return (
    <li className="relative rounded-2xl bg-white shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
      <button
        type="button"
        {...press}
        className="flex min-h-16 w-full select-none items-center gap-3 rounded-2xl py-3 pr-12 pl-3 text-left [-webkit-touch-callout:none]"
      >
        <span aria-hidden className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-soft text-lg">
          {EXPENSE_ICONS[expense.category]}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-base font-semibold">{expense.title}</span>
          <span className="block text-xs text-ink-muted">
            {payerLabel} 결제 · {splitLabel}
            {expense.memo ? ` · ${expense.memo}` : ""}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-base font-bold">{formatMoney(expense.amount, expense.currency)}</span>
          {expense.currency !== "KRW" && (
            <span className="block text-xs text-ink-muted">
              {krw === null ? "환율 없음" : `≈ ${formatMoney(Math.round(krw), "KRW")}`}
            </span>
          )}
        </span>
      </button>
      <CardMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        label={`${expense.title} 설정`}
        items={[
          { label: "수정", href: editHref },
          {
            label: "삭제",
            danger: true,
            onSelect: () => {
              if (canEdit() && window.confirm(`'${expense.title}' 지출을 삭제할까요?`)) deleteExpense(expense.id);
            },
          },
        ]}
      />
    </li>
  );
}
