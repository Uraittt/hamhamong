import type { Metadata } from "next";
import BudgetView from "@/components/BudgetView";

export const metadata: Metadata = { title: "가계부 · 햄하몽" };

export default function BudgetPage() {
  return <BudgetView />;
}
