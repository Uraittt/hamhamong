"use client";

// 앱 데이터 저장소 (2단계: Supabase 온라인 저장)
//
// 화면들이 쓰는 함수 이름과 모양은 1단계(브라우저 저장) 때와 같아요.
// 대신 속은 이렇게 움직여요:
//   1) 로그인하면 내 여행·장소·준비물·지출을 한 번에 불러와 앱 안에 들고 있어요 (loadAppData)
//   2) 고치면 화면에 "바로" 반영하고, 뒤에서 Supabase에 저장해요 (persist)
//   3) 저장에 실패하면 안내줄을 띄우고, 서버에 있는 내용으로 다시 맞춰요
//
// "지금 보는 여행"만은 기기마다 다를 수 있어서 지금처럼 브라우저에 저장해요.

import { useSyncExternalStore } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  AppData,
  ChecklistItem,
  ChecklistTemplate,
  ExchangeRate,
  Expense,
  ExpenseInput,
  Place,
  PlaceInput,
  Trip,
  TripInput,
} from "@/types/trip";
import { DEFAULT_CHECKLIST_TEMPLATE } from "@/data/checklistTemplates";
import { getSupabase } from "@/lib/supabase";
import {
  checklistFromRow,
  checklistToRow,
  expenseFromRow,
  expenseToRow,
  placeFromRow,
  placeToRow,
  templateFromDb,
  tripFromRow,
  tripToRow,
  type ChecklistRow,
  type ExpenseRow,
  type PlaceRow,
  type TripRow,
} from "@/lib/db";

// ---------- 앱 안에 들고 있는 데이터 ----------

let state: AppData | null = null; // null = 아직 안 불러옴
let userId: string | null = null; // 지금 로그인한 사람

// 데이터가 바뀌면 화면들에게 "다시 그려!"라고 알려주는 명단
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 저장된 데이터를 화면에서 쓰는 도구. 아직 불러오기 전이면 null */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, () => state, () => null);
}

function current(): AppData {
  if (!state || !userId) throw new Error("데이터를 아직 불러오지 않았어요");
  return state;
}

function setState(next: AppData) {
  state = next;
  emit();
}

// "지금 보는 여행"은 기기(브라우저)마다 따로, 사람마다 따로
const currentTripKey = (uid: string) => `hamhamong:currentTrip:${uid}`;

function rememberCurrentTrip(id: string | null) {
  if (!userId) return;
  try {
    if (id) window.localStorage.setItem(currentTripKey(userId), id);
    else window.localStorage.removeItem(currentTripKey(userId));
  } catch {
    // 브라우저 저장이 막혀 있어도 앱은 계속 쓸 수 있게
  }
}

// ---------- 저장 실패 안내 ----------

export type SaveError = { id: number; message: string; detail: string };
let saveError: SaveError | null = null;
const errorListeners = new Set<() => void>();

function showSaveError(message: string, detail: string) {
  saveError = { id: Date.now(), message, detail };
  errorListeners.forEach((l) => l());
}

/** 저장 실패 안내줄이 쓰는 도구 */
export function useSaveError(): SaveError | null {
  return useSyncExternalStore(
    (l) => {
      errorListeners.add(l);
      return () => {
        errorListeners.delete(l);
      };
    },
    () => saveError,
    () => null,
  );
}

export function clearSaveError() {
  saveError = null;
  errorListeners.forEach((l) => l());
}

/** 저장 중 생긴 오류를 사람이 읽을 수 있는 한국어로 */
function saveErrorMessage(err: unknown): string {
  if (err instanceof UserFacingError) return err.message;
  if (typeof navigator !== "undefined" && !navigator.onLine) return "인터넷 연결이 끊겨서 저장하지 못했어요.";
  return "저장하지 못했어요. 잠시 뒤 다시 해 주세요.";
}

class UserFacingError extends Error {}

// ---------- 서버에 저장하기 (차례대로 한 줄로 세워서) ----------

// 저장은 고친 순서대로 하나씩 해요. (예: 여행을 만들고 바로 장소를 넣어도 순서가 꼬이지 않게)
let queue: Promise<void> = Promise.resolve();
let pending = 0;

type Supabase = SupabaseClient;

/** Supabase 응답에 오류가 있으면 던지기 */
function check<T extends { error: unknown }>(res: T): T {
  if (res.error) throw res.error;
  return res;
}

function persist(op: (sb: Supabase) => Promise<unknown>) {
  pending++;
  queue = queue
    .then(async () => {
      const sb = getSupabase();
      if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");
      await op(sb);
    })
    .catch(async (err) => {
      console.warn("저장 실패:", err);
      // 화면과 서버가 서로 달라지지 않게, 서버에 있는 내용으로 다시 맞추기
      // (인터넷이 끊겨 있으면 지금은 못 맞추고, 다시 연결될 때 맞춰요 → 아래 "online")
      const resynced = userId
        ? await loadAppData(userId).then(
            () => true,
            () => false,
          )
        : false;
      showSaveError(
        saveErrorMessage(err),
        resynced ? "서버에 저장된 내용으로 다시 맞췄어요." : "인터넷이 다시 연결되면 저장된 내용으로 맞춰요.",
      );
    })
    .finally(() => {
      pending--;
    });
}

// ---------- 불러오기 ----------

/** 로그인한 사람의 여행·장소·준비물·지출·기본 준비물을 불러와요 */
export async function loadAppData(uid: string): Promise<void> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");

  const [tripsRes, profileRes] = await Promise.all([
    sb.from("trips").select("*").order("created_at"),
    sb.from("profiles").select("checklist_template").eq("id", uid).maybeSingle(),
  ]);
  check(tripsRes);
  check(profileRes);
  const trips = (tripsRes.data as TripRow[]).map(tripFromRow);
  const tripIds = trips.map((t) => t.id);

  let places: Place[] = [];
  let checklist: ChecklistItem[] = [];
  let expenses: Expense[] = [];
  if (tripIds.length > 0) {
    const [p, c, e] = await Promise.all([
      sb.from("places").select("*").in("trip_id", tripIds),
      sb.from("checklist_items").select("*").in("trip_id", tripIds),
      sb.from("expenses").select("*").in("trip_id", tripIds),
    ]);
    places = (check(p).data as PlaceRow[]).map(placeFromRow);
    checklist = (check(c).data as ChecklistRow[]).map(checklistFromRow);
    expenses = (check(e).data as ExpenseRow[]).map((r) => expenseFromRow(r, uid));
  }

  let currentTripId: string | null = null;
  try {
    currentTripId = window.localStorage.getItem(currentTripKey(uid));
  } catch {
    // 무시
  }

  userId = uid;
  setState({
    version: 1,
    currentTripId,
    trips,
    places,
    checklist,
    expenses,
    checklistTemplate: templateFromDb(profileRes.data?.checklist_template),
  });
}

/**
 * 다른 기기에서 고친 내용을 받아오기 (앱으로 돌아왔을 때 등).
 * 아직 저장 중인 게 있으면 그게 끝난 뒤에, 그래도 남아 있으면 건너뛰어요.
 */
export async function refreshAppData(): Promise<void> {
  if (!userId) return;
  await queue;
  if (pending > 0 || !userId) return;
  await loadAppData(userId).catch(() => {});
}

// 인터넷이 끊긴 채 저장에 실패하면 그때는 서버 내용으로 맞출 수도 없어요.
// 그래서 인터넷이 다시 연결되는 순간 서버 내용으로 다시 맞춰요.
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    refreshAppData();
  });
}

/** 로그아웃하면 들고 있던 데이터 비우기 */
export function resetAppData() {
  state = null;
  userId = null;
  emit();
}

// 고유 번호(UUID) 만들기. DB가 UUID 형식만 받아서 예비 방법도 UUID로
function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

// ---------- 여행 ----------

/** 새 여행 저장 → 방금 만든 여행을 "지금 보는 여행"으로 */
export function createTrip(input: TripInput): Trip {
  const data = current();
  const now = new Date().toISOString();
  const trip: Trip = { id: newId(), ...input, createdBy: userId!, createdAt: now, updatedAt: now };
  setState({ ...data, trips: [...data.trips, trip], currentTripId: trip.id });
  rememberCurrentTrip(trip.id);
  // 만들면 DB가 자동으로 나를 첫 멤버(owner)로 넣어요
  persist(async (sb) => check(await sb.from("trips").insert({ id: trip.id, ...tripToRow(trip) })));
  return trip;
}

/** 여행 정보 수정 */
export function updateTrip(id: string, input: TripInput) {
  const data = current();
  const now = new Date().toISOString();
  const trips = data.trips.map((t) => (t.id === id ? { ...t, ...input, updatedAt: now } : t));
  setState({ ...data, trips });
  const trip = trips.find((t) => t.id === id);
  if (trip) persist(async (sb) => check(await sb.from("trips").update(tripToRow(trip)).eq("id", id)));
}

/** 여행 삭제 (그 여행의 일정·준비물·지출도 DB에서 같이 지워져요) */
export function deleteTrip(id: string) {
  const data = current();
  const trips = data.trips.filter((t) => t.id !== id);
  const currentTripId = data.currentTripId === id ? (trips[0]?.id ?? null) : data.currentTripId;
  setState({
    ...data,
    trips,
    places: data.places.filter((p) => p.tripId !== id),
    checklist: data.checklist.filter((c) => c.tripId !== id),
    expenses: data.expenses.filter((e) => e.tripId !== id),
    currentTripId,
  });
  rememberCurrentTrip(currentTripId);
  persist(async (sb) => {
    const { data: deleted } = check(await sb.from("trips").delete().eq("id", id).select("id"));
    // 보안 규칙상 여행은 만든 사람만 지울 수 있어요 (아니면 0줄이 지워짐)
    if (!deleted || deleted.length === 0) throw new UserFacingError("이 여행은 만든 사람만 지울 수 있어요.");
  });
}

/** 일정·준비물·가계부 탭에서 보여줄 여행 고르기 (이 기기에만 저장) */
export function setCurrentTrip(id: string) {
  setState({ ...current(), currentTripId: id });
  rememberCurrentTrip(id);
}

// ---------- 장소(일정) ----------

/** 어떤 여행의 어떤 날 장소들을 순서대로 */
export function getDayPlaces(data: AppData, tripId: string, day: number): Place[] {
  return data.places
    .filter((p) => p.tripId === tripId && p.day === day)
    .sort((a, b) => a.order - b.order);
}

// 그날 맨 뒤에 붙일 순서 번호
function nextOrder(data: AppData, tripId: string, day: number): number {
  const places = getDayPlaces(data, tripId, day);
  return places.length === 0 ? 0 : places[places.length - 1].order + 1;
}

/** 장소 추가 (그날 맨 뒤에 붙음) */
export function addPlace(tripId: string, input: PlaceInput): Place {
  const data = current();
  const place: Place = { id: newId(), tripId, order: nextOrder(data, tripId, input.day), ...input };
  setState({ ...data, places: [...data.places, place] });
  persist(async (sb) => check(await sb.from("places").insert(placeToRow(place))));
  return place;
}

/** 장소 수정 (날짜를 바꾸면 새 날짜의 맨 뒤로 이동) */
export function updatePlace(id: string, input: PlaceInput) {
  const data = current();
  const places = data.places.map((p) => {
    if (p.id !== id) return p;
    const order = p.day === input.day ? p.order : nextOrder(data, p.tripId, input.day);
    return { ...p, ...input, order };
  });
  setState({ ...data, places });
  const place = places.find((p) => p.id === id);
  if (place) persist(async (sb) => check(await sb.from("places").update(placeToRow(place)).eq("id", id)));
}

/** 장소 삭제 */
export function deletePlace(id: string) {
  const data = current();
  setState({ ...data, places: data.places.filter((p) => p.id !== id) });
  persist(async (sb) => check(await sb.from("places").delete().eq("id", id)));
}

/** 여러 장소의 순서 번호를 서버에 저장 */
function persistPlaceOrders(changed: Place[]) {
  if (changed.length === 0) return;
  persist(async (sb) => {
    const results = await Promise.all(
      changed.map((p) => sb.from("places").update({ sort_order: p.order }).eq("id", p.id)),
    );
    results.forEach(check);
  });
}

/** 같은 날 안에서 한 칸 위(-1) 또는 아래(+1)로 */
export function movePlace(id: string, direction: -1 | 1) {
  const data = current();
  const place = data.places.find((p) => p.id === id);
  if (!place) return;
  const dayPlaces = getDayPlaces(data, place.tripId, place.day);
  const index = dayPlaces.findIndex((p) => p.id === id);
  const neighbor = dayPlaces[index + direction];
  if (!neighbor) return; // 이미 맨 위/맨 아래
  // 두 장소의 순서 번호를 맞바꿈
  const places = data.places.map((p) => {
    if (p.id === place.id) return { ...p, order: neighbor.order };
    if (p.id === neighbor.id) return { ...p, order: place.order };
    return p;
  });
  setState({ ...data, places });
  persistPlaceOrders(places.filter((p) => p.id === place.id || p.id === neighbor.id));
}

/** 그날 장소 순서를 통째로 바꾸기 (거리순 정렬, 되돌리기에서 사용). ids 순서대로 0,1,2… */
export function setDayOrder(ids: string[]) {
  const data = current();
  const position = new Map(ids.map((id, i) => [id, i]));
  const places = data.places.map((p) => (position.has(p.id) ? { ...p, order: position.get(p.id)! } : p));
  setState({ ...data, places });
  persistPlaceOrders(places.filter((p) => position.has(p.id)));
}

// ---------- 준비물 ----------

/** 어떤 여행의 준비물 (순서대로) */
export function getTripChecklist(data: AppData, tripId: string): ChecklistItem[] {
  return data.checklist.filter((c) => c.tripId === tripId).sort((a, b) => a.order - b.order);
}

/** 준비물 여러 개 추가 (맨 뒤에). 이미 같은 이름이 있으면 건너뜀. 추가된 개수를 돌려줌 */
export function addChecklistItems(tripId: string, texts: string[]): number {
  const data = current();
  const existing = getTripChecklist(data, tripId);
  const names = new Set(existing.map((c) => c.text.trim()));
  let order = existing.length === 0 ? 0 : existing[existing.length - 1].order + 1;
  const added: ChecklistItem[] = [];
  for (const raw of texts) {
    const text = raw.trim();
    if (text === "" || names.has(text)) continue;
    names.add(text);
    added.push({ id: newId(), tripId, text, checked: false, order: order++ });
  }
  if (added.length > 0) {
    setState({ ...data, checklist: [...data.checklist, ...added] });
    persist(async (sb) => check(await sb.from("checklist_items").insert(added.map(checklistToRow))));
  }
  return added.length;
}

function updateChecklistItem(id: string, change: (c: ChecklistItem) => ChecklistItem) {
  const data = current();
  const checklist = data.checklist.map((c) => (c.id === id ? change(c) : c));
  setState({ ...data, checklist });
  const item = checklist.find((c) => c.id === id);
  if (item) {
    persist(async (sb) =>
      check(await sb.from("checklist_items").update({ text: item.text, checked: item.checked }).eq("id", id)),
    );
  }
}

/** 챙김 표시 켜기/끄기 */
export function toggleChecklistItem(id: string) {
  updateChecklistItem(id, (c) => ({ ...c, checked: !c.checked }));
}

/** 준비물 이름 고치기 */
export function renameChecklistItem(id: string, text: string) {
  updateChecklistItem(id, (c) => ({ ...c, text: text.trim() }));
}

/** 준비물 삭제 */
export function deleteChecklistItem(id: string) {
  const data = current();
  setState({ ...data, checklist: data.checklist.filter((c) => c.id !== id) });
  persist(async (sb) => check(await sb.from("checklist_items").delete().eq("id", id)));
}

// ---------- 가계부 ----------

/** 어떤 여행의 지출 (날짜 → 넣은 순서) */
export function getTripExpenses(data: AppData, tripId: string): Expense[] {
  return data.expenses
    .filter((e) => e.tripId === tripId)
    .sort((a, b) => a.day - b.day || a.order - b.order);
}

function nextExpenseOrder(data: AppData, tripId: string, day: number): number {
  const same = data.expenses.filter((e) => e.tripId === tripId && e.day === day);
  return same.length === 0 ? 0 : Math.max(...same.map((e) => e.order)) + 1;
}

/** 지출 추가 (그날 맨 뒤에) */
export function addExpense(tripId: string, input: ExpenseInput): Expense {
  const data = current();
  const expense: Expense = { id: newId(), tripId, order: nextExpenseOrder(data, tripId, input.day), ...input };
  setState({ ...data, expenses: [...data.expenses, expense] });
  const me = userId!;
  persist(async (sb) => check(await sb.from("expenses").insert(expenseToRow(expense, me))));
  return expense;
}

/** 지출 수정 (날짜를 바꾸면 새 날의 맨 뒤로) */
export function updateExpense(id: string, input: ExpenseInput) {
  const data = current();
  const expenses = data.expenses.map((e) => {
    if (e.id !== id) return e;
    const order = e.day === input.day ? e.order : nextExpenseOrder(data, e.tripId, input.day);
    return { ...e, ...input, order };
  });
  setState({ ...data, expenses });
  const expense = expenses.find((e) => e.id === id);
  const me = userId!;
  if (expense) persist(async (sb) => check(await sb.from("expenses").update(expenseToRow(expense, me)).eq("id", id)));
}

/** 지출 삭제 */
export function deleteExpense(id: string) {
  const data = current();
  setState({ ...data, expenses: data.expenses.filter((e) => e.id !== id) });
  persist(async (sb) => check(await sb.from("expenses").delete().eq("id", id)));
}

/** 여행에 환율 저장 (그 통화 지출의 원화 금액이 모두 다시 계산됨) */
export function setExchangeRate(tripId: string, currency: string, rate: ExchangeRate) {
  const data = current();
  const trips = data.trips.map((t) =>
    t.id === tripId ? { ...t, exchangeRates: { ...t.exchangeRates, [currency]: rate } } : t,
  );
  setState({ ...data, trips });
  const rates = trips.find((t) => t.id === tripId)?.exchangeRates ?? {};
  persist(async (sb) => check(await sb.from("trips").update({ exchange_rates: rates }).eq("id", tripId)));
}

// ---------- 기본 준비물 (내 계정에 저장) ----------

/** 지금 쓰는 기본 준비물 (고친 적이 없으면 앱의 기본값) */
export function getChecklistTemplate(data: AppData): ChecklistTemplate {
  return data.checklistTemplate ?? DEFAULT_CHECKLIST_TEMPLATE;
}

function persistTemplate(template: ChecklistTemplate | null) {
  const me = userId!;
  persist(async (sb) =>
    check(await sb.from("profiles").update({ checklist_template: template }).eq("id", me)),
  );
}

/** 기본 준비물 저장 */
export function saveChecklistTemplate(template: ChecklistTemplate) {
  setState({ ...current(), checklistTemplate: template });
  persistTemplate(template);
}

/** 처음 목록으로 되돌리기 (고친 목록을 지움) */
export function resetChecklistTemplate() {
  setState({ ...current(), checklistTemplate: undefined });
  persistTemplate(null);
}

/** 지금 보는 여행 (선택된 게 없거나 지워졌으면 첫 번째 여행) */
export function getCurrentTrip(data: AppData): Trip | null {
  return data.trips.find((t) => t.id === data.currentTripId) ?? data.trips[0] ?? null;
}
