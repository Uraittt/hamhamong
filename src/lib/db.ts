// 앱 모양(camelCase) ↔ Supabase 표 모양(snake_case) 바꾸기
// 이름 짝은 docs/데이터구조.md "앱 이름 ↔ DB 이름" 표와 같아요.

import type {
  BankAccount,
  ChecklistCheck,
  ChecklistItem,
  ChecklistTemplate,
  ExchangeRate,
  Expense,
  ExpenseCategory,
  Place,
  PlaceCategory,
  Trip,
  TripBankAccount,
  TripMember,
  WeeklyHours,
} from "@/types/trip";

// DB에서 빈 칸은 null로 와요. 앱은 "없음"을 undefined로 쓰니 바꿔 줘요
const opt = <T>(v: T | null | undefined): T | undefined => (v === null ? undefined : v);
// 반대로 저장할 때는 undefined를 null로 보내야 예전 값이 지워져요
const nul = <T>(v: T | undefined): T | null => (v === undefined ? null : v);

// ---------- 여행 ----------

export type TripRow = {
  id: string;
  title: string;
  city: string;
  city_id: string | null;
  country: string | null;
  is_domestic: boolean | null;
  city_center: { lat: number; lng: number } | null;
  start_date: string;
  end_date: string;
  exchange_rates: Record<string, ExchangeRate> | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
};

export function tripFromRow(r: TripRow): Trip {
  const rates = r.exchange_rates ?? {};
  return {
    id: r.id,
    title: r.title,
    city: r.city,
    cityId: opt(r.city_id),
    country: opt(r.country),
    isDomestic: opt(r.is_domestic),
    cityCenter: opt(r.city_center),
    startDate: r.start_date,
    endDate: r.end_date,
    exchangeRates: Object.keys(rates).length > 0 ? rates : undefined,
    createdBy: opt(r.created_by),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** 여행 저장용 칸 (id·만든 사람·시각은 DB가 채우거나 따로 보냄) */
export function tripToRow(t: Trip) {
  return {
    title: t.title,
    city: t.city,
    city_id: nul(t.cityId),
    country: nul(t.country),
    is_domestic: nul(t.isDomestic),
    city_center: nul(t.cityCenter),
    start_date: t.startDate,
    end_date: t.endDate,
    exchange_rates: t.exchangeRates ?? {},
  };
}

// ---------- 장소 ----------

export type PlaceRow = {
  id: string;
  trip_id: string;
  day: number;
  sort_order: number;
  name: string;
  category: PlaceCategory;
  time: string | null;
  memo: string | null;
  map_url: string | null;
  lat: number | null;
  lng: number | null;
  hours: WeeklyHours | null;
  hours_source: "google" | "manual" | null;
  kind?: "place" | "memo" | null; // 11_메모카드.sql 이전 DB에는 이 칸이 없어요
};

export function placeFromRow(r: PlaceRow): Place {
  return {
    id: r.id,
    tripId: r.trip_id,
    ...(r.kind === "memo" ? { kind: "memo" as const } : {}),
    day: r.day,
    order: r.sort_order,
    name: r.name,
    category: r.category,
    time: opt(r.time),
    memo: opt(r.memo),
    mapUrl: opt(r.map_url),
    lat: opt(r.lat),
    lng: opt(r.lng),
    hours: opt(r.hours),
    hoursSource: opt(r.hours_source),
  };
}

export function placeToRow(p: Place): PlaceRow {
  const row: PlaceRow = {
    id: p.id,
    trip_id: p.tripId,
    day: p.day,
    sort_order: p.order,
    name: p.name,
    category: p.category,
    time: nul(p.time),
    memo: nul(p.memo),
    map_url: nul(p.mapUrl),
    lat: nul(p.lat),
    lng: nul(p.lng),
    hours: nul(p.hours),
    hours_source: nul(p.hoursSource),
  };
  // kind 칸은 메모일 때만 보내요: 11_메모카드.sql 실행 전 DB에서도 보통 장소 저장은 그대로 되게
  if (p.kind === "memo") row.kind = "memo";
  return row;
}

// ---------- 준비물 ----------

export type ChecklistRow = {
  id: string;
  trip_id: string;
  text: string;
  checked: boolean;
  sort_order: number;
  assignee?: string | null; // 07_준비물담당자.sql 이전 DB에는 이 칸이 없어요
  assign_all?: boolean; // 08_준비물모두.sql 이전 DB에는 이 칸이 없어요
  assignees?: string[] | null; // 09_준비물여러명.sql 이전 DB에는 이 칸이 없어요
};

export function checklistFromRow(r: ChecklistRow): ChecklistItem {
  return {
    id: r.id,
    tripId: r.trip_id,
    text: r.text,
    checked: r.checked,
    order: r.sort_order,
    assignee: r.assignee ?? undefined,
    assignAll: r.assign_all ? true : undefined,
    assignees: r.assignees && r.assignees.length > 0 ? r.assignees : undefined,
  };
}

export function checklistToRow(c: ChecklistItem): ChecklistRow {
  const row: ChecklistRow = { id: c.id, trip_id: c.tripId, text: c.text, checked: c.checked, sort_order: c.order };
  // 담당자가 있을 때만 보내요 (새 준비물은 늘 "안 정함"이라 SQL 실행 전 DB에서도 저장돼요)
  if (c.assignee) row.assignee = c.assignee;
  if (c.assignAll) row.assign_all = true;
  if (c.assignees && c.assignees.length > 0) row.assignees = c.assignees;
  return row;
}

export type ChecklistCheckRow = { id: string; item_id: string; trip_id: string; user_id: string };

export function checkFromRow(r: ChecklistCheckRow): ChecklistCheck {
  return { id: r.id, itemId: r.item_id, tripId: r.trip_id, userId: r.user_id };
}

export function checkToRow(c: ChecklistCheck): ChecklistCheckRow {
  return { id: c.id, item_id: c.itemId, trip_id: c.tripId, user_id: c.userId };
}

// ---------- 지출 ----------
// 사람은 DB와 앱 모두 계정 id로 적어요 (하영 님 폰에서는 하영 님이 "나"로 보여요).
// 아직 아무도 안 들어온 여행에서는 이름 "하영"이 남아 있을 수 있고,
// 처음 들어온 사람의 계정 id로 DB가 바꿔 줘요 (supabase/migrations/05_함께하기.sql).

export type ExpenseRow = {
  id: string;
  trip_id: string;
  title: string;
  amount: number | string;
  currency: string;
  category: ExpenseCategory;
  paid_by: string;
  split_among: string[] | null;
  split_with: string | null; // 예전 방식 (0.8까지). 새로 저장할 때도 예전 앱이 읽을 수 있게 채워 둠
  day: number;
  sort_order: number;
  memo: string | null;
};

/**
 * DB 한 줄 → 앱의 지출.
 * memberIds: 그 여행 멤버 계정 id (가입 순). split_among이 비어 있는 예전 줄을 풀 때 써요
 */
export function expenseFromRow(r: ExpenseRow, memberIds: string[]): Expense {
  let splitAmong = r.split_among ?? [];
  if (splitAmong.length === 0) {
    // 예전 앱이 저장한 줄: 'both'면 멤버 전원(혼자인 여행이면 + "하영"), 아니면 그 한 사람
    if (r.split_with === "both") splitAmong = memberIds.length <= 1 ? [...memberIds, "하영"] : memberIds;
    else if (r.split_with) splitAmong = [r.split_with];
    else splitAmong = [r.paid_by];
  }
  return {
    id: r.id,
    tripId: r.trip_id,
    title: r.title,
    amount: Number(r.amount),
    currency: r.currency,
    category: r.category,
    paidBy: r.paid_by,
    splitAmong,
    day: r.day,
    order: r.sort_order,
    memo: opt(r.memo),
  };
}

export function expenseToRow(e: Expense): ExpenseRow {
  return {
    id: e.id,
    trip_id: e.tripId,
    title: e.title,
    amount: e.amount,
    currency: e.currency,
    category: e.category,
    paid_by: e.paidBy,
    split_among: e.splitAmong,
    // 예전 앱용: 한 사람 몫이면 그 사람, 여러 명이면 'both'
    split_with: e.splitAmong.length === 1 ? e.splitAmong[0] : "both",
    day: e.day,
    sort_order: e.order,
    memo: nul(e.memo),
  };
}

// ---------- 멤버 ----------

export type MemberRow = {
  trip_id: string;
  user_id: string;
  role: "owner" | "member";
  joined_at: string;
};

export function memberFromRow(r: MemberRow, names: Map<string, string>): TripMember {
  return {
    tripId: r.trip_id,
    userId: r.user_id,
    role: r.role,
    displayName: names.get(r.user_id) ?? "",
    joinedAt: r.joined_at,
  };
}

// ---------- 기본 준비물 (profiles.checklist_template) ----------

export function templateFromDb(v: unknown): ChecklistTemplate | undefined {
  if (!v || typeof v !== "object") return undefined;
  const t = v as Partial<ChecklistTemplate>;
  if (!Array.isArray(t.overseas) || !Array.isArray(t.domestic) || !Array.isArray(t.common)) return undefined;
  return { overseas: t.overseas, domestic: t.domestic, common: t.common };
}

// ---------- 정산 계좌 (bank_accounts, trip_bank_accounts) ----------

export type BankAccountRow = { user_id: string; bank: string; number: string; holder: string };
export type TripBankAccountRow = BankAccountRow & { trip_id: string };

export function bankAccountFromRow(r: BankAccountRow): BankAccount {
  return { userId: r.user_id, bank: r.bank, number: r.number, holder: r.holder };
}

export function tripBankAccountFromRow(r: TripBankAccountRow): TripBankAccount {
  return { ...bankAccountFromRow(r), tripId: r.trip_id };
}
