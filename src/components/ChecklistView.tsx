"use client";

import { useRef, useState } from "react";
import ChecklistItemRow from "@/components/ChecklistItemRow";
import ChecklistSelectRow from "@/components/ChecklistSelectRow";
import CurrentTripNotice from "@/components/CurrentTripNotice";
import EmptyState from "@/components/EmptyState";
import OtherTripLink from "@/components/OtherTripLink";
import PageHeader from "@/components/PageHeader";
import Link from "next/link";
import { templateItems } from "@/data/checklistTemplates";
import AssigneeSheet from "@/components/AssigneeSheet";
import { checklistOwner, checklistProgress, getTripMembers, personLabel } from "@/lib/people";
import {
  addChecklistItems,
  deleteChecklistItems,
  getChecklistTemplate,
  getCurrentTrip,
  getTripChecklist,
  setChecklistOwner,
  useAppData,
} from "@/lib/storage";
import type { ChecklistItem } from "@/types/trip";

const editLinkClass =
  "flex h-11 items-center justify-center text-sm font-semibold text-sky-deep active:opacity-70";

// 준비물 탭 전체: 진행 막대 + 추가 칸 + 남은 것 / 챙긴 것
export default function ChecklistView() {
  const data = useAppData();
  const trip = data ? getCurrentTrip(data) : null;
  const [draft, setDraft] = useState("");
  const [mineOnly, setMineOnly] = useState(false); // [내 담당]만 보기
  const [assigningId, setAssigningId] = useState<string | null>(null); // 담당자 고르기 창을 연 준비물
  // 목록 편집: 켜면 체크 칸이 '지울 것 고르기'로 바뀌어요
  const [editMode, setEditMode] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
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

  const allItems = getTripChecklist(data, trip.id);
  // 함께하는 사람이 있을 때만 담당자 이름표와 [전체]/[내 담당]을 보여줘요
  const members = getTripMembers(data, trip.id);
  const shared = members.length > 1;
  const progressOf = (c: ChecklistItem) => checklistProgress(data, c);
  // 편집 중에는 [내 담당]과 상관없이 모든 준비물을 보여줘요
  const filtering = shared && mineOnly && !editMode;
  // 담당이 '모두'면 누구의, '고른 사람들'이면 그 사람들의 [내 담당]에 들어가요
  const mineItems = allItems.filter((c) => progressOf(c).mine);
  const items = filtering ? mineItems : allItems;
  // [내 담당]은 내가 챙겼는지, [전체]는 다 챙겼는지('모두'는 멤버 전원)로 나눠요
  const isPacked = (c: ChecklistItem) => (filtering ? progressOf(c).myChecked : progressOf(c).done);
  const remaining = items.filter((c) => !isPacked(c));
  const packed = items.filter(isPacked);
  const percent = items.length === 0 ? 0 : Math.round((packed.length / items.length) * 100);

  const domestic = trip.isDomestic ?? trip.country === "대한민국";
  // 사용자가 고친 기본 준비물 (없으면 앱 기본값)
  const template = templateItems(getChecklistTemplate(data), domestic);
  const names = new Set(allItems.map((c) => c.text.trim()));
  const assigning = assigningId ? allItems.find((c) => c.id === assigningId) : undefined;

  const rowAssignee = (c: ChecklistItem) => {
    if (!shared) return undefined;
    const onOpen = () => setAssigningId(c.id);
    const owner = checklistOwner(data, c);
    const name = (id: string) => personLabel(data, trip.id, id);
    if (owner.kind === "all" || owner.kind === "some") {
      const { count, total } = progressOf(c);
      // 고른 사람이 (나가서) 한 명만 남았으면 이름으로
      if (owner.kind === "some" && owner.ids.length === 1) {
        return { label: name(owner.ids[0]), spoken: `${name(owner.ids[0])}, ${count === 1 ? "챙김" : "아직"}`, onOpen };
      }
      const who = owner.kind === "all" ? "모두" : owner.ids.map(name).join(", ");
      return {
        label: `${owner.kind === "all" ? "모두" : `${total}명`} ${count}/${total}`,
        spoken: `${who}, ${total}명 중 ${count}명 챙김`,
        onOpen,
      };
    }
    return { label: owner.kind === "one" ? name(owner.id) : null, onOpen };
  };
  // 한 줄 그리기: 체크 칸은 내 체크(내가 담당이 아닌 각자 체크 준비물은 다 챙겼는지), 흐리게는 위에서 나눈 기준
  // 목록 편집: 지울 것 고르기 (지금 목록에 있는 것만 셈)
  const pickedNow = picked.filter((id) => allItems.some((c) => c.id === id));
  const allPicked = allItems.length > 0 && pickedNow.length === allItems.length;
  const togglePick = (id: string) =>
    setPicked((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  const startEdit = () => {
    setPicked([]);
    setEditMode(true);
  };
  const endEdit = () => {
    setPicked([]);
    setEditMode(false);
  };
  const deletePicked = () => {
    if (pickedNow.length === 0) return;
    if (!window.confirm(`준비물 ${pickedNow.length}개를 삭제할까요?`)) return;
    deleteChecklistItems(pickedNow);
    endEdit();
  };

  const row = (item: ChecklistItem) => {
    if (editMode) {
      return (
        <ChecklistSelectRow
          key={item.id}
          item={item}
          done={isPacked(item)}
          selected={pickedNow.includes(item.id)}
          onToggle={() => togglePick(item.id)}
        />
      );
    }
    const p = progressOf(item);
    return (
      <ChecklistItemRow
        key={item.id}
        item={item}
        checked={p.canCheck ? p.myChecked : p.done}
        done={isPacked(item)}
        assignee={rowAssignee(item)}
      />
    );
  };
  const missing = template.filter((t) => !names.has(t.trim()));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (draft.trim() === "") return;
    // 인터넷이 끊겨서 못 넣었으면(-1) 쓰던 글자는 그대로 둬요
    if (addChecklistItems(trip.id, [draft], "top") < 0) return;
    setDraft("");
    inputRef.current?.focus(); // 이어서 바로 다음 준비물 입력
  };

  return (
    <>
      <PageHeader title="준비물" subtitle={trip.title} />
      <main className={`flex flex-col gap-5 px-5 ${editMode ? "pb-28" : "pb-8"}`}>
        <OtherTripLink className="-mb-3" />
        {!editMode && items.length > 0 && (
          <section aria-label="챙긴 정도" className="rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
            <p className="text-base font-bold">
              {packed.length === items.length
                ? filtering
                  ? "내 담당은 다 챙겼어요! 🎉"
                  : "다 챙겼어요! 🎉"
                : `${filtering ? "내 담당 " : ""}${items.length}개 중 ${packed.length}개 챙겼어요`}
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

        <form onSubmit={handleAdd} className={editMode ? "hidden" : "flex gap-2"}>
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

        {allItems.length > 0 &&
          (editMode ? (
            // 목록 편집 중: 고른 개수 + [전체 선택] + [완료]
            <div className="-mt-1 flex items-center gap-1">
              <p className="text-base font-bold" aria-live="polite">
                {pickedNow.length}개 선택
              </p>
              <button
                type="button"
                onClick={() => setPicked(allPicked ? [] : allItems.map((c) => c.id))}
                className="ml-auto h-11 rounded-full px-3 text-sm font-semibold text-sky-deep active:bg-sky-soft"
              >
                {allPicked ? "선택 해제" : "전체 선택"}
              </button>
              <button
                type="button"
                onClick={endEdit}
                className="h-11 rounded-full bg-sky-deep px-4 text-sm font-semibold text-white active:opacity-80"
              >
                완료
              </button>
            </div>
          ) : (
            <div className="-mt-1 flex items-center gap-2">
              {shared && (
                // [전체] / [내 담당] 고르기
                <div role="radiogroup" aria-label="보기" className="flex gap-2">
                  {[
                    { mine: false, label: `전체 ${allItems.length}` },
                    { mine: true, label: `내 담당 ${mineItems.length}` },
                  ].map((o) => (
                    <button
                      key={o.label}
                      type="button"
                      role="radio"
                      aria-checked={mineOnly === o.mine}
                      onClick={() => setMineOnly(o.mine)}
                      className={`h-11 rounded-full px-4 text-sm font-semibold ${
                        mineOnly === o.mine
                          ? "bg-sky-deep text-white"
                          : "border border-line bg-white text-ink-muted active:bg-sky-soft"
                      }`}
                    >
                      {o.label}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={startEdit}
                className="ml-auto h-11 rounded-full px-3 text-sm font-semibold text-sky-deep active:bg-sky-soft"
              >
                편집
              </button>
            </div>
          ))}

        {allItems.length === 0 ? (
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
            {filtering && items.length === 0 && (
              <p className="rounded-2xl bg-white px-4 py-5 text-center text-sm text-ink-muted shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
                내가 맡은 준비물이 아직 없어요.
                <br />
                [전체]에서 준비물 오른쪽 <b className="font-semibold">+담당</b>을 눌러 정해 보세요.
              </p>
            )}
            {remaining.length > 0 && (
              <ul aria-label="남은 준비물" className="flex flex-col gap-2">
                {remaining.map(row)}
              </ul>
            )}
            {packed.length > 0 && (
              <section aria-labelledby="packed-title" className="flex flex-col gap-2">
                <h2 id="packed-title" className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                  챙긴 것 {packed.length}
                  <span aria-hidden className="h-px flex-1 bg-line" />
                </h2>
                <ul className="flex flex-col gap-2">
                  {packed.map(row)}
                </ul>
              </section>
            )}

            {/* 목록이 있어도 기본 준비물을 이어서 쓸 수 있게 (편집 중엔 숨김) */}
            <div className={editMode ? "hidden" : "flex flex-col items-center gap-1 pt-2"}>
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

      {editMode && allItems.length > 0 && (
        // 목록 편집: 하단 탭 바로 위에 고정된 삭제 버튼 (✨ 버튼보다 위에 덮어요)
        <div className="fixed inset-x-0 bottom-[calc(64px+env(safe-area-inset-bottom))] z-40 mx-auto max-w-[480px] border-t border-line bg-white/95 px-5 py-3 backdrop-blur">
          <button
            type="button"
            disabled={pickedNow.length === 0}
            onClick={deletePicked}
            className="h-12 w-full rounded-2xl bg-red-600 text-base font-semibold text-white active:opacity-80 disabled:opacity-40"
          >
            {pickedNow.length === 0 ? "지울 준비물을 골라 주세요" : `선택한 ${pickedNow.length}개 삭제`}
          </button>
        </div>
      )}

      {assigning && (
        <AssigneeSheet
          itemText={assigning.text}
          members={members}
          labelOf={(id) => personLabel(data, trip.id, id)}
          current={checklistOwner(data, assigning)}
          allowGroups={data.checksReady}
          onPick={(owner) => {
            setChecklistOwner(assigning.id, owner);
            setAssigningId(null);
          }}
          onClose={() => setAssigningId(null)}
        />
      )}
    </>
  );
}
