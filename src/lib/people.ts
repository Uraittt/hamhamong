// 여행을 함께하는 사람들: 순서 정하기, 화면에 보일 이름

import type { AppData, ChecklistItem, TripMember } from "@/types/trip";

/** 아직 아무도 안 들어온 여행에서 쓰던 이름 (1단계 가계부의 "하영") */
export const LEGACY_PARTNER = "하영";

/** 그 여행의 멤버 (나 → 들어온 순서) */
export function getTripMembers(data: AppData, tripId: string): TripMember[] {
  return data.members
    .filter((m) => m.tripId === tripId)
    .sort((a, b) => {
      if (a.userId === data.me) return -1;
      if (b.userId === data.me) return 1;
      return a.joinedAt.localeCompare(b.joinedAt) || a.userId.localeCompare(b.userId);
    });
}

/** 지금 그 여행에 나 말고 다른 멤버가 있는지 */
export function hasOthers(data: AppData, tripId: string): boolean {
  return getTripMembers(data, tripId).some((m) => m.userId !== data.me);
}

/** 내가 그 여행을 만든 사람인지 */
export function isTripOwner(data: AppData, tripId: string): boolean {
  const trip = data.trips.find((t) => t.id === tripId);
  return trip?.createdBy === data.me;
}

/**
 * 정산에 나오는 사람 (계정 id 또는 "하영"): 멤버 전원(나 → 들어온 순서),
 * 그리고 지출에는 있지만 지금 멤버가 아닌 사람(나간 멤버, 예전 "하영")을 뒤에.
 */
export function settlementPeople(data: AppData, tripId: string): string[] {
  const keys = getTripMembers(data, tripId).map((m) => m.userId);
  for (const e of data.expenses) {
    if (e.tripId !== tripId) continue;
    for (const k of [e.paidBy, ...e.splitAmong]) if (!keys.includes(k)) keys.push(k);
  }
  return keys;
}

/** 사람 한 명의 화면 이름: 나 → "나", 멤버 → 이름, 그 밖 → "나간 멤버" */
export function personLabel(data: AppData, tripId: string, key: string): string {
  if (key === data.me) return "나";
  const member = data.members.find((m) => m.tripId === tripId && m.userId === key);
  if (member) return member.displayName || "이름 없음";
  if (key === LEGACY_PARTNER) return LEGACY_PARTNER;
  return "나간 멤버";
}

/** 준비물 담당자 (지금 그 여행 멤버일 때만. 나간 사람이면 "안 정함"처럼 null) */
export function checklistAssignee(data: AppData, tripId: string, assignee: string | undefined): string | null {
  if (!assignee) return null;
  return data.members.some((m) => m.tripId === tripId && m.userId === assignee) ? assignee : null;
}

/**
 * 준비물 담당
 * - none: 안 정함
 * - one:  한 명 (준비물 체크 하나를 같이 써요)
 * - all:  모두 (나중에 들어올 사람 포함, 각자 체크)
 * - some: 고른 사람들 (그 사람들만 각자 체크)
 */
export type ChecklistOwner =
  | { kind: "none" }
  | { kind: "one"; id: string }
  | { kind: "all" }
  | { kind: "some"; ids: string[] };

/** 준비물 담당 알아내기. 지금 그 여행 멤버가 아닌 사람은 빼요 */
export function checklistOwner(data: AppData, item: ChecklistItem): ChecklistOwner {
  if (item.assignAll) return { kind: "all" };
  if (item.assignees && item.assignees.length > 0) {
    // 멤버 순서(나 → 들어온 순서)대로
    const ids = getTripMembers(data, item.tripId)
      .map((m) => m.userId)
      .filter((id) => item.assignees!.includes(id));
    return ids.length > 0 ? { kind: "some", ids } : { kind: "none" };
  }
  const one = checklistAssignee(data, item.tripId, item.assignee);
  return one ? { kind: "one", id: one } : { kind: "none" };
}

/**
 * 준비물 한 개를 누가 얼마나 챙겼는지.
 * - mine: 내 담당인지 ('모두'면 멤버 모두에게, '고른 사람들'이면 그 사람들에게)
 * - canCheck: 내가 체크 칸을 바꿀 수 있는지 ('고른 사람들'에 내가 없으면 false)
 * - myChecked: 내가 챙겼는지 (각자 체크면 내 체크, 아니면 준비물 체크)
 * - done: 다 챙겼는지 (각자 체크면 담당 전원이 체크해야)
 * - count/total: 각자 체크일 때 챙긴 사람 수 / 담당 수
 */
export function checklistProgress(data: AppData, item: ChecklistItem) {
  const owner = checklistOwner(data, item);
  if (owner.kind === "none" || owner.kind === "one") {
    const mine = owner.kind === "one" && owner.id === data.me;
    return { mine, canCheck: true, myChecked: item.checked, done: item.checked, count: 0, total: 0 };
  }
  const group = owner.kind === "all" ? getTripMembers(data, item.tripId).map((m) => m.userId) : owner.ids;
  const checkedBy = new Set(data.checks.filter((k) => k.itemId === item.id).map((k) => k.userId));
  const count = group.filter((id) => checkedBy.has(id)).length;
  const inGroup = group.includes(data.me);
  return {
    mine: inGroup,
    canCheck: inGroup,
    myChecked: checkedBy.has(data.me),
    done: group.length > 0 && count === group.length,
    count,
    total: group.length,
  };
}

/** 멤버 명단 한 줄 표시: "나, 하영" */
export function memberNames(data: AppData, tripId: string): string {
  return getTripMembers(data, tripId)
    .map((m) => personLabel(data, tripId, m.userId))
    .join(", ");
}

/** 지출 목록의 짧은 "누구 몫" 표시: 모두 / 나만 / 하영만 / 3명 */
export function splitShort(data: AppData, tripId: string, splitAmong: string[]): string {
  const memberIds = getTripMembers(data, tripId).map((m) => m.userId);
  if (splitAmong.length === 1) return `${personLabel(data, tripId, splitAmong[0])}만`;
  const everyone =
    memberIds.length > 1 &&
    splitAmong.length === memberIds.length &&
    memberIds.every((id) => splitAmong.includes(id));
  return everyone ? "모두" : `${splitAmong.length}명`;
}
