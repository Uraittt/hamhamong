import type { Metadata } from "next";
import ChecklistView from "@/components/ChecklistView";

export const metadata: Metadata = { title: "준비물 · 햄하몽" };

export default function ChecklistPage() {
  return <ChecklistView />;
}
