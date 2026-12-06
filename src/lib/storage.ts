"use client";

import { useSyncExternalStore } from "react";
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

// 브라우저 저장소(localStorage)에 쓰는 이름. 구조가 크게 바뀌면 v2로 올림
const STORAGE_KEY = "hamhamong:v1";

const EMPTY_DATA: AppData = {
  version: 1,
  currentTripId: null,
  trips: [],
  places: [],
  checklist: [],
  expenses: [],
};

// 같은 내용을 매번 새로 읽지 않도록 마지막으로 읽은 값을 기억해 둠
let cachedRaw: string | null | undefined;
let cachedData: AppData = EMPTY_DATA;

function readData(): AppData {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedData;
  cachedRaw = raw;
  try {
    cachedData = raw ? { ...EMPTY_DATA, ...JSON.parse(raw) } : EMPTY_DATA;
  } catch {
    // 저장된 내용이 망가졌으면 빈 상태로 시작
    cachedData = EMPTY_DATA;
  }
  return cachedData;
}

// 저장 내용이 바뀌면 화면들에게 "다시 그려!"라고 알려주는 명단
const listeners = new Set<() => void>();

function writeData(data: AppData) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // 같은 폰에서 다른 탭(창)이 바꾼 내용도 반영
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * 저장된 데이터를 화면에서 쓰는 도구.
 * 서버에서 처음 그릴 때는 아직 브라우저 저장소를 못 보니 null(불러오는 중)을 돌려줘요.
 */
export function useAppData(): AppData | null {
  return useSyncExternalStore(subscribe, readData, () => null);
}

// 고유 번호 만들기 (일부 환경에서 randomUUID가 없을 때를 대비한 예비 방법 포함)
function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
}

/** 새 여행 저장 → 방금 만든 여행을 "지금 보는 여행"으로 */
export function createTrip(input: TripInput): Trip {
  const data = readData();
  const now = new Date().toISOString();
  const trip: Trip = { id: newId(), ...input, createdAt: now, updatedAt: now };
  writeData({ ...data, trips: [...data.trips, trip], currentTripId: trip.id });
  return trip;
}

/** 여행 정보 수정 */
export function updateTrip(id: string, input: TripInput) {
  const data = readData();
  const now = new Date().toISOString();
  writeData({
    ...data,
    trips: data.trips.map((t) =>
      t.id === id ? { ...t, ...input, updatedAt: now } : t,
    ),
  });
}

/** 여행 삭제 (그 여행의 일정·준비물·지출도 같이 삭제) */
export function deleteTrip(id: string) {
  const data = readData();
  const trips = data.trips.filter((t) => t.id !== id);
  writeData({
    ...data,
    trips,
    places: data.places.filter((p) => p.tripId !== id),
    checklist: data.checklist.filter((c) => c.tripId !== id),
    expenses: data.expenses.filter((e) => e.tripId !== id),
    currentTripId:
      data.currentTripId === id ? (trips[0]?.id ?? null) : data.currentTripId,
  });
}

/** 일정·준비물·가계부 탭에서 보여줄 여행 고르기 */
export function setCurrentTrip(id: string) {
  writeData({ ...readData(), currentTripId: id });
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
  const data = readData();
  const place: Place = {
    id: newId(),
    tripId,
    order: nextOrder(data, tripId, input.day),
    ...input,
  };
  writeData({ ...data, places: [...data.places, place] });
  return place;
}

/** 장소 수정 (날짜를 바꾸면 새 날짜의 맨 뒤로 이동) */
export function updatePlace(id: string, input: PlaceInput) {
  const data = readData();
  writeData({
    ...data,
    places: data.places.map((p) => {
      if (p.id !== id) return p;
      const order = p.day === input.day ? p.order : nextOrder(data, p.tripId, input.day);
      return { ...p, ...input, order };
    }),
  });
}

/** 장소 삭제 */
export function deletePlace(id: string) {
  const data = readData();
  writeData({ ...data, places: data.places.filter((p) => p.id !== id) });
}

/** 같은 날 안에서 한 칸 위(-1) 또는 아래(+1)로 */
export function movePlace(id: string, direction: -1 | 1) {
  const data = readData();
  const place = data.places.find((p) => p.id === id);
  if (!place) return;
  const dayPlaces = getDayPlaces(data, place.tripId, place.day);
  const index = dayPlaces.findIndex((p) => p.id === id);
  const neighbor = dayPlaces[index + direction];
  if (!neighbor) return; // 이미 맨 위/맨 아래
  // 두 장소의 순서 번호를 맞바꿈
  writeData({
    ...data,
    places: data.places.map((p) => {
      if (p.id === place.id) return { ...p, order: neighbor.order };
      if (p.id === neighbor.id) return { ...p, order: place.order };
      return p;
    }),
  });
}

/** 그날 장소 순서를 통째로 바꾸기 (거리순 정렬, 되돌리기에서 사용). ids 순서대로 0,1,2… */
export function setDayOrder(ids: string[]) {
  const data = readData();
  const position = new Map(ids.map((id, i) => [id, i]));
  writeData({
    ...data,
    places: data.places.map((p) => (position.has(p.id) ? { ...p, order: position.get(p.id)! } : p)),
  });
}

// ---------- 준비물 ----------

/** 어떤 여행의 준비물 (순서대로) */
export function getTripChecklist(data: AppData, tripId: string): ChecklistItem[] {
  return data.checklist.filter((c) => c.tripId === tripId).sort((a, b) => a.order - b.order);
}

/** 준비물 여러 개 추가 (맨 뒤에). 이미 같은 이름이 있으면 건너뜀. 추가된 개수를 돌려줌 */
export function addChecklistItems(tripId: string, texts: string[]): number {
  const data = readData();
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
  if (added.length > 0) writeData({ ...data, checklist: [...data.checklist, ...added] });
  return added.length;
}

/** 챙김 표시 켜기/끄기 */
export function toggleChecklistItem(id: string) {
  const data = readData();
  writeData({
    ...data,
    checklist: data.checklist.map((c) => (c.id === id ? { ...c, checked: !c.checked } : c)),
  });
}

/** 준비물 이름 고치기 */
export function renameChecklistItem(id: string, text: string) {
  const data = readData();
  writeData({
    ...data,
    checklist: data.checklist.map((c) => (c.id === id ? { ...c, text: text.trim() } : c)),
  });
}

/** 준비물 삭제 */
export function deleteChecklistItem(id: string) {
  const data = readData();
  writeData({ ...data, checklist: data.checklist.filter((c) => c.id !== id) });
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
  const data = readData();
  const expense: Expense = { id: newId(), tripId, order: nextExpenseOrder(data, tripId, input.day), ...input };
  writeData({ ...data, expenses: [...data.expenses, expense] });
  return expense;
}

/** 지출 수정 (날짜를 바꾸면 새 날의 맨 뒤로) */
export function updateExpense(id: string, input: ExpenseInput) {
  const data = readData();
  writeData({
    ...data,
    expenses: data.expenses.map((e) => {
      if (e.id !== id) return e;
      const order = e.day === input.day ? e.order : nextExpenseOrder(data, e.tripId, input.day);
      return { ...e, ...input, order };
    }),
  });
}

/** 지출 삭제 */
export function deleteExpense(id: string) {
  const data = readData();
  writeData({ ...data, expenses: data.expenses.filter((e) => e.id !== id) });
}

/** 여행에 환율 저장 (그 통화 지출의 원화 금액이 모두 다시 계산됨) */
export function setExchangeRate(tripId: string, currency: string, rate: ExchangeRate) {
  const data = readData();
  writeData({
    ...data,
    trips: data.trips.map((t) =>
      t.id === tripId ? { ...t, exchangeRates: { ...t.exchangeRates, [currency]: rate } } : t,
    ),
  });
}

// ---------- 기본 준비물 ----------

/** 지금 쓰는 기본 준비물 (고친 적이 없으면 앱의 기본값) */
export function getChecklistTemplate(data: AppData): ChecklistTemplate {
  return data.checklistTemplate ?? DEFAULT_CHECKLIST_TEMPLATE;
}

/** 기본 준비물 저장 */
export function saveChecklistTemplate(template: ChecklistTemplate) {
  writeData({ ...readData(), checklistTemplate: template });
}

/** 처음 목록으로 되돌리기 (고친 목록을 지움) */
export function resetChecklistTemplate() {
  const data = readData();
  writeData({ ...data, checklistTemplate: undefined });
}

/** 지금 보는 여행 (선택된 게 없거나 지워졌으면 첫 번째 여행) */
export function getCurrentTrip(data: AppData): Trip | null {
  return (
    data.trips.find((t) => t.id === data.currentTripId) ?? data.trips[0] ?? null
  );
}
