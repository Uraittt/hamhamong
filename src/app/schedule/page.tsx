import type { Metadata } from "next";
import ScheduleView from "@/components/ScheduleView";

export const metadata: Metadata = { title: "일정 · 햄하몽" };

export default function SchedulePage() {
  return <ScheduleView />;
}
