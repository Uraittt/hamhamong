"use client";

import { useRef, useState } from "react";
import ChecklistItemRow from "@/components/ChecklistItemRow";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import EmptyState from "@/components/EmptyState";
import OtherTripLink from "@/components/OtherTripLink";
import PageHeader from "@/components/PageHeader";
import Link from "next/link";
import { templateItems } from "@/data/checklistTemplates";
import {
  addChecklistItems,
  getChecklistTemplate,
  getCurrentTrip,
  getTripChecklist,
  useAppData,
} from "@/lib/storage";

const editLinkClass =
  "flex h-11 items-center justify-center text-sm font-semibold text-sky-deep active:opacity-70";

// 준비물 탭 전체: 진행 막대 + 추가 칸 + 남은 것 / 챙긴 것
export default function ChecklistView() {
  const data = useAppData();
  const trip = data ? getCurrentTrip(data) : null;
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  if (!data || !trip) {
    return (
      <>
        <PageHeader title="준비물" />
        <main className="px-5">
          <CurrentTripNotice
            icon="🧳"
            noTripDescription="여행을 만들면 챙길 물건을 체크리스트로 관리할 수 있어요."
            comingSoon=""
          />
        </main>
      </>
    );
  }

  const items = getTripChecklist(data, trip.id);
  const remaining = items.filter((c) => !c.checked);
  const packed = items.filter((c) => c.checked);
  const percent = items.length === 0 ? 0 : Math.round((packed.length / items.length) * 100);

  const domestic = trip.isDomestic ?? trip.country === "대한민국";
  // 사용자가 고친 기본 준비물 (없으면 앱 기본값)
  const template = templateItems(getChecklistTemplate(data), domestic);
  const names = new Set(items.map((c) => c.text.trim()));
  const missing = template.filter((t) => !names.has(t.trim()));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim() === "") return;
    // 인터넷이 끊겨서 못 넣었으면(-1) 쓰던 글자는 그대로 둬요
    if (addChecklistItems(trip.id, [draft]) < 0) return;
    setDraft("");
    inputRef.current?.focus(); // 이어서 바로 다음 준비물 입력
  };

  return (
    <>
      <PageHeader title="준비물" subtitle={trip.title} />
      <main className="flex flex-col gap-5 px-5 pb-8">
        <OtherTripLink className="-mb-3" />
        {items.length > 0 && (
          <section aria-label="챙긴 정도" className="rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
            <p className="text-base font-bold">
              {packed.length === items.length
                ? "다 챙겼어요! 🎉"
                : `${items.length}개 중 ${packed.length}개 챙겼어요`}
            </p>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              aria-label="준비물 챙긴 비율"
              className="mt-3 flex items-center gap-3"
            >
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-sky-soft">
                <div className="h-full rounded-full bg-sky-deep transition-[width]" style={{ width: `${percent}%` }} />
              </div>
              <span className="w-10 text-right text-sm font-semibold text-sky-deep">{percent}%</span>
            </div>
          </section>
        )}

        <form onSubmit={handleAdd} className="flex gap-2">
          <input
            ref={inputRef}
            aria-label="준비물 입력"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="준비물 입력 (예: 여권)"
            maxLength={40}
            enterKeyHint="done"
            className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-white px-4 text-base outline-none placeholder:text-ink-muted/60 focus:border-sky-brand focus:ring-2 focus:ring-sky-soft"
          />
          <button
            type="submit"
            disabled={draft.trim() === ""}
            className="h-12 shrink-0 rounded-2xl bg-sky-deep px-5 text-base font-semibold text-white disabled:opacity-40"
          >
            추가
          </button>
        </form>

        {items.length === 0 ? (
          <EmptyState
            icon="🧳"
            title="아직 준비물이 없어요"
            description={`위 칸에 직접 적거나, ${domestic ? "국내" : "해외"} 여행 기본 준비물을 불러와 보세요.`}
          >
            <button
              type="button"
              disabled={template.length === 0}
              onClick={() => addChecklistItems(trip.id, template)}
              className="h-12 w-full rounded-2xl border-2 border-sky-deep text-base font-semibold text-sky-deep active:bg-sky-soft disabled:opacity-40"
            >
              기본 준비물 불러오기 ({template.length}개)
            </button>
            <Link href="/checklist/template" className={`${editLinkClass} mt-2`}>
              기본 준비물 편집 ›
            </Link>
          </EmptyState>
        ) : (
          <>
            {remaining.length > 0 && (
              <ul aria-label="남은 준비물" className="flex flex-col gap-2">
                {remaining.map((item) => (
                  <ChecklistItemRow key={item.id} item={item} />
                ))}
              </ul>
            )}
            {packed.length > 0 && (
              <section aria-labelledby="packed-title" className="flex flex-col gap-2">
                <h2 id="packed-title" className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                  챙긴 것 {packed.length}
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </h2>
                <ul className="flex flex-col gap-2">
                  {packed.map((item) => (
                    <ChecklistItemRow key={item.id} item={item} />
                  ))}
                </ul>
              </section>
            )}

            {/* 목록이 있어도 기본 준비물을 이어서 쓸 수 있게 */}
            <div className="flex flex-col items-center gap-1 pt-2">
              {missing.length > 0 && (
                <button
                  type="button"
                  onClick={() => addChecklistItems(trip.id, missing)}
                  className="h-11 rounded-full border border-line bg-white px-4 text-sm font-semibold text-sky-deep active:bg-sky-soft"
                >
                  + 기본 준비물에서 빠진 것 추가 ({missing.length}개)
                </button>
              )}
              <Link href="/checklist/template" className={editLinkClass}>
                기본 준비물 편집 ›
              </Link>
            </div>
          </>
        )}
      </main>
    </>
  );
}
