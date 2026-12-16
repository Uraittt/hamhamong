"use client";

// 앱 데이터 저장소 (2단계: Supabase 온라인 저장)
//
// 화면들이 쓰는 함수 이름과 모양은 1단계(브라우저 저장) 때와 같아요.
// 대신 속은 이렇게 움직여요:
//   1) 로그인하면 내 여행·장소·준비물·지출을 한 번에 불러와 앱 안에 들고 있어요 (loadAppData)
//   2) 고치면 화면에 "바로" 반영하고, 뒤에서 Supabase에 저장해요 (persist)
//      장소·준비물·지출은 "보낼 목록"을 거쳐서, 인터넷이 끊겨도 고칠 수 있어요 (record)
//   3) 저장에 실패하면 안내줄을 띄우고, 서버에 있는 내용으로 다시 맞춰요
//
// "지금 보는 여행"만은 기기마다 다를 수 있어서 지금처럼 브라우저에 저장해요.

import { useSyncExternalStore } from "react";
import type { RealtimeChannel, RealtimePostgresChangesPayload, SupabaseClient } from "@supabase/supabase-js";
import type {
  AppData,
  BankAccount,
  ChecklistCheck,
  ChecklistItem,
  ChecklistTemplate,
  ExchangeRate,
  Expense,
  ExpenseInput,
  Place,
  PlaceInput,
  Trip,
  TripBankAccount,
  TripInput,
  TripMember,
} from "@/types/trip";
import { DEFAULT_CHECKLIST_TEMPLATE } from "@/data/checklistTemplates";
import { getSupabase } from "@/lib/supabase";
import { checklistOwner, type ChecklistOwner } from "@/lib/people";
import {
  bankAccountFromRow,
  checkFromRow,
  checkToRow,
  checklistFromRow,
  checklistToRow,
  expenseFromRow,
  expenseToRow,
  memberFromRow,
  placeFromRow,
  placeToRow,
  templateFromDb,
  tripBankAccountFromRow,
  tripFromRow,
  tripToRow,
  type BankAccountRow,
  type ChecklistCheckRow,
  type ChecklistRow,
  type ExpenseRow,
  type MemberRow,
  type PlaceRow,
  type TripBankAccountRow,
  type TripRow,
} from "@/lib/db";

// ---------- 앱 안에 들고 있는 데이터 ----------

let state: AppData | null = null; // null = 아직 안 불러옴
let userId: string | null = null; // 지금 로그인한 사람
// 손님 모드(2026-12-16): 공유받은 일정을 이 폰에만 저장하는 키. null이면 보통(로그인) 모드
// 손님 모드에서는 서버에 아무것도 보내지 않고, 고칠 때마다 이 키로 브라우저에 저장해요
let guestKey: string | null = null;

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
  if (guestKey) saveGuestCopy();
  else saveCacheSoon();
}

// ---------- 손님 모드 (로그인 없이 공유받은 일정) ----------

function saveGuestCopy() {
  if (!guestKey || !state) return;
  try {
    window.localStorage.setItem(guestKey, JSON.stringify(state));
  } catch {
    // 저장 공간이 가득 차도 화면은 계속 쓸 수 있게
  }
}

/** 지금 손님 모드인지 */
export function isGuestMode(): boolean {
  return guestKey !== null;
}

/**
 * 손님 모드 시작: 받은 일정(data)을 화면에 띄우고, 고칠 때마다 key로 이 폰에 저장해요.
 * 로그인한 사람의 데이터·실시간 연결은 내려놓아요.
 */
export function startGuestData(key: string, data: AppData) {
  stopRealtime();
  outbox = [];
  outboxUid = null;
  userId = data.me;
  syncedAt = null;
  usingCache = false;
  unsavedLocal = false;
  networkDown = false;
  guestKey = key;
  setState(data);
  updateConnection();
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

// tone: "error" = 빨간 안내줄(저장 실패), "info" = 파란 안내줄(끊긴 동안 고친 것 저장 완료 등)
export type SaveError = { id: number; message: string; detail: string; tone: "error" | "info" };
let saveError: SaveError | null = null;
const errorListeners = new Set<() => void>();

function showSaveError(message: string, detail: string) {
  saveError = { id: Date.now(), message, detail, tone: "error" };
  errorListeners.forEach((l) => l());
}

function showNotice(message: string, detail: string) {
  saveError = { id: Date.now(), message, detail, tone: "info" };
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

// ---------- 보낼 목록 (일정·준비물·가계부 고친 것) ----------
//
// 장소·준비물·지출을 고치면 바로 서버로 보내지 않고 "보낼 목록"에 줄 세운 뒤 차례로 보내요.
// - 인터넷이 있으면: 곧바로 보내요 (예전과 똑같이 바로 저장돼요)
// - 끊겼으면: 폰에 보관해 두고(앱을 닫아도 남음) 연결되면 순서대로 보내요
// - 서버가 거절하면(권한 없음 등) 그 건은 버리고 안내 + 서버 내용으로 다시 맞춰요
// - 다른 폰이 이미 지운 걸 고친 경우는 조용히 건너뛰어요 (고칠 줄이 0개)
// - 둘이 같은 걸 고쳤으면 서버에 나중에 도착한 쪽이 이겨요

type OfflineTable = "places" | "checklist_items" | "checklist_checks" | "expenses";
type Op =
  | { kind: "insert"; table: OfflineTable; rows: Record<string, unknown>[] }
  | { kind: "update"; table: OfflineTable; id: string; values: Record<string, unknown> }
  | { kind: "delete"; table: OfflineTable; id: string };
// g = 사람이 한 번 고친 것의 번호 (순서 바꾸기처럼 한 번에 여러 줄이 바뀌어도 1개로 셈)
// offline = 끊긴 동안 고친 것인지 (연결된 뒤 "N개 저장했어요" 안내에 씀)
type OutboxEntry = { g: number; offline: boolean; op: Op };
type OutboxFile = { v: 1; next: number; entries: OutboxEntry[] };

let outbox: OutboxEntry[] = [];
let outboxNext = 1;
let outboxUid: string | null = null;
const outboxKey = (uid: string) => `hamhamong:outbox:${uid}`;

/** 그 계정의 보낼 목록을 폰에서 꺼내기 (계정이 바뀔 때만) */
function loadOutbox(uid: string) {
  if (outboxUid === uid) return;
  outboxUid = uid;
  outbox = [];
  outboxNext = 1;
  try {
    const raw = window.localStorage.getItem(outboxKey(uid));
    if (!raw) return;
    const file = JSON.parse(raw) as OutboxFile;
    if (file.v === 1 && Array.isArray(file.entries)) {
      outbox = file.entries;
      outboxNext = file.next ?? 1;
    }
  } catch {
    // 망가진 파일이면 빈 목록으로
  }
}

function saveOutbox() {
  if (!outboxUid) return;
  try {
    if (outbox.length === 0) window.localStorage.removeItem(outboxKey(outboxUid));
    else {
      const file: OutboxFile = { v: 1, next: outboxNext, entries: outbox };
      window.localStorage.setItem(outboxKey(outboxUid), JSON.stringify(file));
    }
  } catch {
    // 저장 공간이 가득 차도 앱은 계속 (이 경우 앱을 닫으면 못 보낸 게 사라질 수 있어요)
  }
  updateConnection();
}

/** 고친 것 하나(여러 줄일 수 있음)를 보낼 목록에 넣고 보내기 시작 */
function record(...ops: Op[]) {
  if (ops.length === 0 || !userId || guestKey) return; // 손님 모드는 서버에 안 보내요
  loadOutbox(userId);
  updateConnection();
  const g = outboxNext++;
  for (const op of ops) outbox.push({ g, offline: connection.offline, op });
  saveOutbox();
  flushOutbox();
}

/** 보낼 목록의 한 건을 앱 데이터에 반영 (다시 해도 결과가 같아요) */
function applyOp(data: AppData, op: Op): AppData {
  const tripOk = (r: Record<string, unknown>) => data.trips.some((t) => t.id === r.trip_id);
  function apply<T extends { id: string }>(
    list: T[],
    toRow: (x: T) => object,
    fromRow: (r: Record<string, unknown>) => T,
  ): T[] {
    if (op.kind === "delete") return list.filter((x) => x.id !== op.id);
    if (op.kind === "insert") {
      const added = op.rows.filter(tripOk).map(fromRow).filter((n) => !list.some((x) => x.id === n.id));
      return added.length > 0 ? [...list, ...added] : list;
    }
    // 고치기: 그 사이 다른 폰에서 지워졌으면(목록에 없으면) 건너뜀
    return list.map((x) => (x.id === op.id ? fromRow({ ...toRow(x), ...op.values }) : x));
  }
  if (op.table === "places") {
    return { ...data, places: apply(data.places, placeToRow, (r) => placeFromRow(r as unknown as PlaceRow)) };
  }
  if (op.table === "checklist_items") {
    const toRow = (c: ChecklistItem) => ({
      ...checklistToRow(c),
      assignee: c.assignee ?? null,
      assign_all: c.assignAll ?? false,
      assignees: c.assignees ?? [],
    });
    return { ...data, checklist: apply(data.checklist, toRow, (r) => checklistFromRow(r as unknown as ChecklistRow)) };
  }
  if (op.table === "checklist_checks") {
    return { ...data, checks: apply(data.checks, checkToRow, (r) => checkFromRow(r as unknown as ChecklistCheckRow)) };
  }
  const memberIdsOf = (tripId: unknown) => data.members.filter((m) => m.tripId === tripId).map((m) => m.userId);
  return {
    ...data,
    expenses: apply(data.expenses, expenseToRow, (r) => expenseFromRow(r as unknown as ExpenseRow, memberIdsOf(r.trip_id))),
  };
}

/** 서버에서 받은 내용 위에 아직 못 보낸 고친 것을 다시 얹기 */
function withOutbox(data: AppData): AppData {
  return outbox.reduce((d, e) => applyOp(d, e.op), data);
}

async function sendOp(sb: Supabase, op: Op) {
  if (op.kind === "insert") {
    // 보냈는데 답을 못 받아 다시 보내는 경우가 있어서: 이미 있으면 그대로 둬요
    check(await sb.from(op.table).upsert(op.rows, { onConflict: "id", ignoreDuplicates: true }));
  } else if (op.kind === "update") {
    check(await sb.from(op.table).update(op.values).eq("id", op.id));
  } else {
    check(await sb.from(op.table).delete().eq("id", op.id));
  }
}

/** 인터넷 문제로 못 보낸 건지 (서버가 거절한 것과 구분) */
function isNetworkError(err: unknown): boolean {
  if (typeof navigator !== "undefined" && !navigator.onLine) return true;
  const e = err as { code?: unknown; message?: unknown } | null;
  const message = String(e?.message ?? err ?? "");
  return !e?.code && /fetch|network|load failed|timed? ?out|abort/i.test(message);
}

let flushing = false;

/** 보낼 목록을 차례로 보내기 (끊겼으면 다음 기회에). 다른 저장과 같은 줄에 서요 */
function flushOutbox(): Promise<void> {
  if (flushing || outbox.length === 0 || !userId) return queue;
  if (typeof navigator !== "undefined" && !navigator.onLine) return queue;
  flushing = true;
  const uid = userId;
  pending++;
  queue = queue
    .then(async () => {
      const sb = getSupabase();
      if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");
      const savedOffline = new Set<number>();
      let rejected: unknown = null;
      while (outbox.length > 0 && userId === uid) {
        const entry = outbox[0];
        try {
          await sendOp(sb, entry.op);
        } catch (err) {
          if (isNetworkError(err)) {
            // 못 보낸 건 그대로 두고, 끊긴 상태로 표시 → 연결되면 다시
            networkDown = true;
            outbox.forEach((x) => (x.offline = true));
            saveOutbox();
            return;
          }
          // 서버가 거절: 그 고친 것(같은 g)은 버려요
          console.warn("저장 실패:", err);
          rejected = err;
          outbox = outbox.filter((x) => x.g !== entry.g);
          savedOffline.delete(entry.g);
          saveOutbox();
          continue;
        }
        outbox.shift();
        if (entry.offline && !outbox.some((x) => x.g === entry.g)) savedOffline.add(entry.g);
        saveOutbox();
      }
      const wasDown = networkDown || usingCache;
      networkDown = false;
      updateConnection();
      if (rejected) {
        // 화면을 서버 내용으로 다시 맞춰요
        await loadAppData(uid).catch(() => {});
        showSaveError(saveErrorMessage(rejected), "저장하지 못한 건 서버에 저장된 내용으로 다시 맞췄어요.");
      } else if (savedOffline.size > 0) {
        showNotice(`인터넷이 끊긴 동안 고친 ${savedOffline.size}개를 저장했어요.`, "다른 폰에도 이제 보여요.");
      }
      // 보관본을 보던 중이었으면 이제 서버 내용으로
      if (wasDown && !rejected) refreshSoon();
    })
    .finally(() => {
      flushing = false;
      pending--;
      if (pending === 0) saveCacheSoon();
      updateConnection();
      // 보내는 사이 새로 고친 게 들어왔으면 이어서 보내기 (끊긴 상태면 다음 기회에)
      if (outbox.length > 0 && !networkDown) flushOutbox();
    });
  return queue;
}

// 보낸 뒤 새로 불러오기는 지금 줄이 끝난 다음에
function refreshSoon() {
  setTimeout(() => refreshAppData(), 0);
}

// ---------- 인터넷 끊김 대비 (7번) ----------
//
// 1) 서버에서 받은 내용을 폰(브라우저 저장소)에 계정별로 보관해요.
//    인터넷 없이 앱을 열면 보관한 내용으로 보여 줘요 (보기만 가능).
// 2) 끊긴 동안에는 고치기를 막고 안내줄을 띄워요. (고치면 저장에 실패해서 헷갈리니까)
// 3) 다시 연결되면 최신 내용을 받아요.

type Cache = { v: 1; syncedAt: string; data: AppData };
const cacheKey = (uid: string) => `hamhamong:cache:${uid}`;

let syncedAt: string | null = null; // 서버에서 마지막으로 받은 시각
let usingCache = false; // 서버 대신 보관한 내용을 보여 주는 중
let unsavedLocal = false; // 저장에 실패했고 서버 내용으로 아직 못 맞춤 → 그동안은 보관하지 않음
let cacheTimer: ReturnType<typeof setTimeout> | null = null;

function saveCacheSoon() {
  if (cacheTimer) clearTimeout(cacheTimer);
  cacheTimer = setTimeout(() => {
    cacheTimer = null;
    // 저장 중이거나 저장 실패로 서버와 다를 수 있으면 보관하지 않아요 (서버와 같은 내용만 보관)
    if (!state || !userId || !syncedAt || pending > 0 || unsavedLocal) return;
    try {
      const cache: Cache = { v: 1, syncedAt, data: state };
      window.localStorage.setItem(cacheKey(userId), JSON.stringify(cache));
    } catch {
      // 저장 공간이 가득 차도 앱은 계속 쓸 수 있게
    }
  }, 500);
}

function readCache(uid: string): Cache | null {
  try {
    const raw = window.localStorage.getItem(cacheKey(uid));
    if (!raw) return null;
    const cache = JSON.parse(raw) as Cache;
    return cache.v === 1 && cache.data?.me === uid ? cache : null;
  } catch {
    return null;
  }
}

/** 로그아웃할 때 이 폰에 보관한 내용 지우기 */
export function clearOfflineCache(uid: string) {
  try {
    window.localStorage.removeItem(cacheKey(uid));
  } catch {
    // 무시
  }
}

// 연결 상태 (오프라인 띠가 씀)
// unsent = 끊긴 동안 고쳐서 아직 서버에 못 보낸 것 (사람이 한 번 고친 것 = 1개)
export type Connection = { offline: boolean; syncedAt: string | null; unsent: number };
let connection: Connection = { offline: false, syncedAt: null, unsent: 0 };
const connectionListeners = new Set<() => void>();
let networkDown = false; // 폰은 "인터넷 있음"인데 저장하다 연결이 끊긴 상태
function updateConnection() {
  const offline = (typeof navigator !== "undefined" && !navigator.onLine) || usingCache || networkDown;
  const unsent = new Set(outbox.map((e) => e.g)).size;
  if (connection.offline === offline && connection.syncedAt === syncedAt && connection.unsent === unsent) return;
  connection = { offline, syncedAt, unsent };
  connectionListeners.forEach((l) => l());
}

/** 지금 인터넷이 끊겼는지, 언제 받은 내용인지 */
export function useConnection(): Connection {
  return useSyncExternalStore(
    (l) => {
      connectionListeners.add(l);
      return () => {
        connectionListeners.delete(l);
      };
    },
    () => connection,
    () => connection,
  );
}

/**
 * 인터넷이 있어야만 하는 일(여행 만들기·삭제, 초대·나가기, 환율, 기본 준비물, 정산 계좌)을 지금 할 수 있는지.
 * 끊겼으면 안내줄을 띄우고 false. 확인 창을 띄우기 전에도 써요.
 * (일정·준비물·가계부 고치기는 끊겨도 돼요 → 아래 "보낼 목록")
 */
export function canEdit(): boolean {
  updateConnection();
  if (!connection.offline) return true;
  showSaveError(
    "이건 인터넷이 연결돼야 할 수 있어요.",
    "끊긴 동안에는 일정·준비물·가계부만 고칠 수 있어요. 연결되면 다시 해 주세요.",
  );
  return false;
}

/**
 * 처음 열 때: 서버에서 불러오고, 실패하면 이 폰에 보관한 내용으로 열기.
 * 보관한 것도 없으면 오류를 그대로 던져요 (불러오기 실패 화면).
 */
export async function loadAppDataOrCache(uid: string): Promise<void> {
  if (guestKey) return; // 손님 모드 중에는 로그인한 사람 데이터를 불러오지 않아요
  try {
    // 폰이 "인터넷 없음"(비행기 모드 등)이라고 알려주면 기다리지 않고 바로 보관본으로
    // (Supabase는 실패하면 몇 번 다시 시도해서, 그냥 두면 몇 초 걸려요)
    if (!navigator.onLine && readCache(uid)) throw new Error("offline");
    await loadAppData(uid);
  } catch (err) {
    if (guestKey) return;
    const cache = readCache(uid);
    if (!cache) throw err;
    userId = uid;
    syncedAt = cache.syncedAt;
    usingCache = true;
    let currentTripId = cache.data.currentTripId;
    try {
      currentTripId = window.localStorage.getItem(currentTripKey(uid)) ?? currentTripId;
    } catch {
      // 무시
    }
    // 정산 계좌가 생기기 전에 보관한 내용이면 빈 목록으로
    const d = cache.data as Partial<AppData> & AppData;
    loadOutbox(uid);
    // 끊긴 동안 고쳐 둔 것(아직 못 보냄)도 다시 얹어서 보여줘요
    state = withOutbox({
      ...d,
      bankAccounts: d.bankAccounts ?? [],
      tripBankAccounts: d.tripBankAccounts ?? [],
      bankReady: d.bankReady ?? false,
      // '모두' 담당이 생기기 전에 보관한 내용이면 빈 목록으로
      checks: d.checks ?? [],
      checksReady: d.checksReady ?? false,
      // 메모 카드가 생기기 전에 보관한 내용이면 메모 버튼 숨김
      memosReady: d.memosReady ?? false,
      currentTripId,
    });
    emit();
    updateConnection();
  }
}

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
  if (guestKey) return; // 손님 모드는 서버에 안 보내요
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
      if (!resynced) unsavedLocal = true;
      showSaveError(
        saveErrorMessage(err),
        resynced ? "서버에 저장된 내용으로 다시 맞췄어요." : "인터넷이 다시 연결되면 저장된 내용으로 맞춰요.",
      );
    })
    .finally(() => {
      pending--;
      if (pending === 0) saveCacheSoon();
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
  let members: TripMember[] = [];
  if (tripIds.length > 0) {
    const [p, c, e, m] = await Promise.all([
      sb.from("places").select("*").in("trip_id", tripIds),
      sb.from("checklist_items").select("*").in("trip_id", tripIds),
      sb.from("expenses").select("*").in("trip_id", tripIds),
      sb.from("trip_members").select("trip_id, user_id, role, joined_at").in("trip_id", tripIds),
    ]);
    places = (check(p).data as PlaceRow[]).map(placeFromRow);
    checklist = (check(c).data as ChecklistRow[]).map(checklistFromRow);
    const memberRows = (check(m).data as MemberRow[]).sort((a, b) => a.joined_at.localeCompare(b.joined_at));

    // 함께하는 사람들의 화면 이름 (같은 여행에 있는 사람 것만 보여요: DB 보안 규칙)
    const userIds = [...new Set(memberRows.map((r) => r.user_id))];
    const namesRes = check(await sb.from("profiles").select("id, display_name").in("id", userIds));
    const names = new Map(
      (namesRes.data as { id: string; display_name: string }[]).map((r) => [r.id, r.display_name]),
    );
    members = memberRows.map((r) => memberFromRow(r, names));

    const memberIdsOf = (tripId: string) => memberRows.filter((r) => r.trip_id === tripId).map((r) => r.user_id);
    expenses = (check(e).data as ExpenseRow[]).map((r) => expenseFromRow(r, memberIdsOf(r.trip_id)));
  }

  const [bank, checks, memosReady] = await Promise.all([
    loadBankAccounts(sb, tripIds),
    loadChecks(sb, tripIds),
    checkMemosReady(sb),
  ]);

  let currentTripId: string | null = null;
  try {
    currentTripId = window.localStorage.getItem(currentTripKey(uid));
  } catch {
    // 무시
  }

  if (guestKey) return; // 불러오는 사이 손님 모드가 시작됐으면 덮어쓰지 않아요
  userId = uid;
  syncedAt = new Date().toISOString();
  usingCache = false;
  unsavedLocal = false;
  networkDown = false; // 서버에 닿았으니
  loadOutbox(uid);
  updateConnection();
  // 아직 못 보낸 고친 것이 있으면 서버 내용 위에 다시 얹어서 보여줘요 (보내는 건 아래에서)
  setState(
    withOutbox({
      version: 1,
      me: uid,
      currentTripId,
      trips,
      places,
      checklist,
      expenses,
      members,
      checklistTemplate: templateFromDb(profileRes.data?.checklist_template),
      ...bank,
      ...checks,
      memosReady,
    }),
  );
  syncRealtime();
  if (outbox.length > 0) flushOutbox();
}

/**
 * 정산 계좌 불러오기. 보안 규칙 때문에 내 것 + 함께 여행하는 사람 것만 와요.
 * 06_정산계좌.sql을 아직 실행하지 않아 표가 없으면 빈 목록으로 (다른 기능은 그대로 쓰게)
 */
async function loadBankAccounts(
  sb: Supabase,
  tripIds: string[],
): Promise<Pick<AppData, "bankAccounts" | "tripBankAccounts" | "bankReady">> {
  const [a, t] = await Promise.all([
    sb.from("bank_accounts").select("user_id, bank, number, holder"),
    tripIds.length > 0
      ? sb.from("trip_bank_accounts").select("trip_id, user_id, bank, number, holder").in("trip_id", tripIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (a.error || t.error) {
    console.warn("정산 계좌를 불러오지 못했어요 (06_정산계좌.sql 실행 전일 수 있어요):", a.error ?? t.error);
    return { bankAccounts: [], tripBankAccounts: [], bankReady: false };
  }
  return {
    bankAccounts: (a.data as BankAccountRow[]).map(bankAccountFromRow),
    tripBankAccounts: (t.data as TripBankAccountRow[]).map(tripBankAccountFromRow),
    bankReady: true,
  };
}

/**
 * '모두' 준비물의 사람별 체크 불러오기.
 * 08_준비물모두.sql을 아직 실행하지 않아 표가 없으면 빈 목록 + '모두' 숨기기 (다른 기능은 그대로)
 */
async function loadChecks(sb: Supabase, tripIds: string[]): Promise<Pick<AppData, "checks" | "checksReady">> {
  const base = sb.from("checklist_checks").select("id, item_id, trip_id, user_id");
  const res = await (tripIds.length > 0 ? base.in("trip_id", tripIds) : base.limit(0));
  if (res.error) {
    console.warn("'모두' 준비물 체크를 불러오지 못했어요 (08_준비물모두.sql 실행 전일 수 있어요):", res.error);
    return { checks: [], checksReady: false };
  }
  return { checks: (res.data as ChecklistCheckRow[]).map(checkFromRow), checksReady: true };
}

/**
 * 일정 메모 카드를 쓸 수 있는지: places 표에 kind 칸이 있는지 물어봐요 (줄은 안 받아요)
 * 11_메모카드.sql을 아직 실행하지 않았으면 false → [+ 메모] 버튼만 숨기고 나머지는 그대로
 */
async function checkMemosReady(sb: Supabase): Promise<boolean> {
  const res = await sb.from("places").select("kind").limit(0);
  if (res.error) {
    console.warn("메모 카드를 쓸 수 없어요 (11_메모카드.sql 실행 전일 수 있어요):", res.error);
    return false;
  }
  return true;
}

/**
 * 다른 기기에서 고친 내용을 받아오기 (앱으로 돌아왔을 때 등).
 * 아직 저장 중인 게 있으면 그게 끝난 뒤에, 그래도 남아 있으면 건너뛰어요.
 */
export async function refreshAppData(): Promise<void> {
  if (!userId || guestKey) return;
  // 끊긴 동안 고친 게 있으면 먼저 보내요
  await flushOutbox();
  await queue;
  // 아직 저장 중이거나, 못 보낸 게 남았으면(아직 끊김) 지금은 새로 받지 않아요
  if (pending > 0 || outbox.length > 0 || !userId) return;
  await loadAppData(userId).catch(() => {});
}

// 인터넷이 끊긴 채 저장에 실패하면 그때는 서버 내용으로 맞출 수도 없어요.
// 그래서 인터넷이 다시 연결되는 순간 못 보낸 것을 보내고 서버 내용으로 다시 맞춰요.
if (typeof window !== "undefined") {
  window.addEventListener("online", () => {
    updateConnection();
    refreshAppData();
  });
  window.addEventListener("offline", updateConnection);
  // 인터넷은 있는데 서버에 못 닿는 중(보관본을 보거나 저장하다 끊김)이면 30초마다 다시 시도
  window.setInterval(() => {
    if ((usingCache || networkDown) && navigator.onLine) refreshAppData();
  }, 30_000);
}

/** 로그아웃하면 들고 있던 데이터 비우기 */
export function resetAppData() {
  if (guestKey) return; // 손님 모드는 로그인과 상관없어요
  stopRealtime();
  state = null;
  userId = null;
  syncedAt = null;
  usingCache = false;
  unsavedLocal = false;
  networkDown = false;
  // 못 보낸 고친 것은 폰에 그대로 두었다가 같은 계정으로 다시 로그인하면 보내요
  outbox = [];
  outboxUid = null;
  emit();
  updateConnection();
}

// ---------- 실시간 반영 (다른 폰에서 고친 내용을 바로 받기) ----------
//
// Supabase Realtime의 "DB 변경 구독(Postgres Changes)"을 써요.
// - 장소·준비물·지출: 바뀐 한 줄만 화면에 바로 반영
// - 여행·멤버: 새 사람 이름 등이 필요해서 전체를 다시 불러오기
// - 내가 고친 게 아직 저장 중이면 덮어쓰지 않고, 저장이 끝난 뒤 서버 내용으로 한 번 맞추기
// - 연결이 끊겼다 다시 붙으면 놓친 변경을 위해 새로 불러오기
// 지우기(DELETE)는 Supabase가 필터를 걸 수 없어서 따로 받고, 내 화면에 없는 번호는 무시해요.

const MAX_REALTIME_TRIPS = 100; // Realtime "in" 필터는 값 100개까지
let channel: RealtimeChannel | null = null;
let channelKey = "";
let channelSeq = 0;

function stopRealtime() {
  const sb = getSupabase();
  if (channel && sb) sb.removeChannel(channel);
  channel = null;
  channelKey = "";
}

/** 지금 여행 목록에 맞게 구독을 열거나 바꾸기 (여행 목록이 그대로면 아무것도 안 함) */
function syncRealtime() {
  const sb = getSupabase();
  if (!sb || !state || !userId) return;
  const ids = [...state.trips]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, MAX_REALTIME_TRIPS)
    .map((t) => t.id)
    .sort();
  const key = `${userId}|${ids.join(",")}`;
  if (key === channelKey) return;
  stopRealtime();
  channelKey = key;
  if (ids.length === 0) return;

  const inTrips = `(${ids.join(",")})`;
  let joinedOnce = false;
  const ch = sb.channel(`hamhamong-${userId}-${++channelSeq}`);
  for (const table of ["places", "checklist_items", "checklist_checks", "expenses"] as const) {
    ch.on("postgres_changes", { event: "INSERT", schema: "public", table, filter: `trip_id=in.${inTrips}` }, (p) =>
      onRowChange(table, p),
    );
    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table, filter: `trip_id=in.${inTrips}` }, (p) =>
      onRowChange(table, p),
    );
    ch.on("postgres_changes", { event: "DELETE", schema: "public", table }, (p) => onRowChange(table, p));
  }
  ch.on("postgres_changes", { event: "*", schema: "public", table: "trips", filter: `id=in.${inTrips}` }, () =>
    reloadSoon(),
  );
  ch.on("postgres_changes", { event: "*", schema: "public", table: "trip_members", filter: `trip_id=in.${inTrips}` }, () =>
    reloadSoon(),
  );
  // 지운 여행·나간 멤버 (필터가 안 걸려서 내 여행인지 직접 확인)
  ch.on("postgres_changes", { event: "DELETE", schema: "public", table: "trips" }, (p) => {
    if (state?.trips.some((t) => t.id === (p.old as { id?: string }).id)) reloadSoon();
  });
  ch.on("postgres_changes", { event: "DELETE", schema: "public", table: "trip_members" }, (p) => {
    if (state?.trips.some((t) => t.id === (p.old as { trip_id?: string }).trip_id)) reloadSoon();
  });
  ch.subscribe((status) => {
    if (status !== "SUBSCRIBED") return;
    // 처음 연결은 방금 불러온 내용이라 그대로, 다시 연결된 거면 그사이 놓친 변경을 받아오기
    if (joinedOnce) refreshAppData();
    joinedOnce = true;
  });
  channel = ch;
}

type Row = { id: string; trip_id?: string };
type RealtimeTable = "places" | "checklist_items" | "checklist_checks" | "expenses";

/** 장소·준비물·지출 한 줄이 바뀌었을 때 */
function onRowChange(table: RealtimeTable, payload: RealtimePostgresChangesPayload<Record<string, unknown>>) {
  if (!state || !userId) return;
  const data = state;
  if (payload.eventType === "DELETE") {
    const id = (payload.old as Partial<Row>).id;
    if (!id) return;
    const has =
      table === "places"
        ? data.places.some((x) => x.id === id)
        : table === "checklist_items"
          ? data.checklist.some((x) => x.id === id)
          : table === "checklist_checks"
            ? data.checks.some((x) => x.id === id)
            : data.expenses.some((x) => x.id === id);
    if (!has) return; // 다른 여행(또는 이미 지운 것)
    if (pending > 0 || outbox.length > 0) return resyncAfterSaves();
    if (table === "places") setState({ ...data, places: data.places.filter((x) => x.id !== id) });
    else if (table === "checklist_items") setState({ ...data, checklist: data.checklist.filter((x) => x.id !== id) });
    else if (table === "checklist_checks") setState({ ...data, checks: data.checks.filter((x) => x.id !== id) });
    else setState({ ...data, expenses: data.expenses.filter((x) => x.id !== id) });
    return;
  }

  const row = payload.new as unknown as Row;
  if (!row.trip_id || !data.trips.some((t) => t.id === row.trip_id)) return;
  if (pending > 0 || outbox.length > 0) return resyncAfterSaves();
  const upsert = <T extends { id: string }>(list: T[], item: T) =>
    list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
  if (table === "places") {
    setState({ ...data, places: upsert(data.places, placeFromRow(row as unknown as PlaceRow)) });
  } else if (table === "checklist_items") {
    setState({ ...data, checklist: upsert(data.checklist, checklistFromRow(row as unknown as ChecklistRow)) });
  } else if (table === "checklist_checks") {
    setState({ ...data, checks: upsert(data.checks, checkFromRow(row as unknown as ChecklistCheckRow)) });
  } else {
    const memberIds = data.members.filter((m) => m.tripId === row.trip_id).map((m) => m.userId);
    setState({ ...data, expenses: upsert(data.expenses, expenseFromRow(row as unknown as ExpenseRow, memberIds)) });
  }
}

// 여행·멤버가 바뀌면 잠깐 모았다가 한 번에 새로 불러오기
let reloadTimer: ReturnType<typeof setTimeout> | null = null;
function reloadSoon() {
  if (reloadTimer) clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => {
    reloadTimer = null;
    resyncAfterSaves();
  }, 300);
}

// 내 저장이 모두 끝난 뒤 서버 내용으로 한 번 맞추기
let resyncWaiting = false;
function resyncAfterSaves() {
  if (resyncWaiting) return;
  resyncWaiting = true;
  (async () => {
    while (pending > 0) await queue;
    resyncWaiting = false;
    await refreshAppData();
  })();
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
export function createTrip(input: TripInput): Trip | null {
  if (!canEdit()) return null;
  const data = current();
  const now = new Date().toISOString();
  const trip: Trip = { id: newId(), ...input, createdBy: userId!, createdAt: now, updatedAt: now };
  const owner: TripMember = { tripId: trip.id, userId: userId!, role: "owner", displayName: "", joinedAt: now };
  setState({ ...data, trips: [...data.trips, trip], members: [...data.members, owner], currentTripId: trip.id });
  rememberCurrentTrip(trip.id);
  // 만들면 DB가 자동으로 나를 첫 멤버(owner)로 넣어요
  persist(async (sb) => check(await sb.from("trips").insert({ id: trip.id, ...tripToRow(trip) })));
  // 저장이 끝난 뒤 새 여행도 실시간으로 받기
  queue.then(syncRealtime);
  return trip;
}

/** 여행 정보 수정 */
export function updateTrip(id: string, input: TripInput) {
  if (!canEdit()) return;
  const data = current();
  const now = new Date().toISOString();
  const trips = data.trips.map((t) => (t.id === id ? { ...t, ...input, updatedAt: now } : t));
  setState({ ...data, trips });
  const trip = trips.find((t) => t.id === id);
  if (trip) persist(async (sb) => check(await sb.from("trips").update(tripToRow(trip)).eq("id", id)));
}

/** 여행 삭제 (그 여행의 일정·준비물·지출도 DB에서 같이 지워져요) */
export function deleteTrip(id: string) {
  if (!canEdit()) return;
  const data = current();
  const trips = data.trips.filter((t) => t.id !== id);
  const currentTripId = data.currentTripId === id ? (trips[0]?.id ?? null) : data.currentTripId;
  setState({
    ...data,
    trips,
    places: data.places.filter((p) => p.tripId !== id),
    checklist: data.checklist.filter((c) => c.tripId !== id),
    checks: data.checks.filter((c) => c.tripId !== id),
    expenses: data.expenses.filter((e) => e.tripId !== id),
    members: data.members.filter((m) => m.tripId !== id),
    currentTripId,
  });
  rememberCurrentTrip(currentTripId);
  persist(async (sb) => {
    const { data: deleted } = check(await sb.from("trips").delete().eq("id", id).select("id"));
    // 보안 규칙상 여행은 만든 사람만 지울 수 있어요 (아니면 0줄이 지워짐)
    if (!deleted || deleted.length === 0) throw new UserFacingError("이 여행은 만든 사람만 지울 수 있어요.");
  });
  syncRealtime();
}

/** 일정·준비물·가계부 탭에서 보여줄 여행 고르기 (이 기기에만 저장) */
export function setCurrentTrip(id: string) {
  setState({ ...current(), currentTripId: id });
  rememberCurrentTrip(id);
}

// 여행 탭에서 여행 카드를 눌렀다는 표시 (일정 탭이 한 번 읽고 지움)
// 일정 화면은 다른 탭에 가도 숨겨진 채 남아 있어서, "새로 열었다"는 걸 따로 알려 줘야 해요
let openTodayTripId: string | null = null;

/** 여행 카드를 눌렀을 때: 일정 탭이 이 여행을 오늘의 Day부터 보여 주도록 표시 */
export function requestOpenToday(tripId: string) {
  openTodayTripId = tripId;
}

/** 일정 탭에서: 이 여행에 표시가 있으면 true를 돌려주고 표시를 지움 */
export function takeOpenTodayRequest(tripId: string): boolean {
  if (openTodayTripId !== tripId) return false;
  openTodayTripId = null;
  return true;
}

// ---------- 함께하기 ----------

/** 여행에서 나가기 (만든 사람이 아닌 멤버만). 이 폰에서 그 여행이 사라져요 */
export function leaveTrip(id: string) {
  if (!canEdit()) return;
  const data = current();
  const me = userId!;
  const trips = data.trips.filter((t) => t.id !== id);
  const currentTripId = data.currentTripId === id ? (trips[0]?.id ?? null) : data.currentTripId;
  setState({
    ...data,
    trips,
    places: data.places.filter((p) => p.tripId !== id),
    checklist: data.checklist.filter((c) => c.tripId !== id),
    checks: data.checks.filter((c) => c.tripId !== id),
    expenses: data.expenses.filter((e) => e.tripId !== id),
    members: data.members.filter((m) => m.tripId !== id),
    tripBankAccounts: data.tripBankAccounts.filter((a) => a.tripId !== id),
    currentTripId,
  });
  rememberCurrentTrip(currentTripId);
  // 이 여행에서만 받으려고 적어 둔 계좌는 나가기 전에 지워요 (남은 멤버에게 계속 보이지 않게)
  if (data.bankReady && data.tripBankAccounts.some((a) => a.tripId === id && a.userId === me)) {
    persist(async (sb) => check(await sb.from("trip_bank_accounts").delete().eq("trip_id", id).eq("user_id", me)));
  }
  persist(async (sb) => check(await sb.from("trip_members").delete().eq("trip_id", id).eq("user_id", me)));
  syncRealtime();
}

// 초대 링크 주소: 지금 열린 사이트 주소 + /join/코드
const inviteUrl = (code: string) => `${window.location.origin}/join/${code}`;

/**
 * 초대 링크 받기. 아직 하루 넘게 남은 링크가 있으면 그걸 다시 쓰고, 없으면 새로 만들어요(7일).
 * (방금 만든 여행이 아직 저장 중일 수 있어서, 저장이 끝난 뒤에 해요)
 */
export async function getInviteLink(tripId: string): Promise<string> {
  await queue;
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");
  const soon = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const found = check(
    await sb
      .from("trip_invites")
      .select("code")
      .eq("trip_id", tripId)
      .gt("expires_at", soon)
      .order("expires_at", { ascending: false })
      .limit(1),
  );
  const existing = (found.data as { code: string }[])[0];
  if (existing) return inviteUrl(existing.code);
  const made = check(await sb.from("trip_invites").insert({ trip_id: tripId }).select("code").single());
  return inviteUrl((made.data as { code: string }).code);
}

/** 초대 링크로 들어왔을 때 보여줄 여행 정보 (코드가 없으면 null) */
export type InviteInfo = {
  tripId: string;
  title: string;
  city: string;
  startDate: string;
  endDate: string;
  expired: boolean;
  alreadyMember: boolean;
  inviterName: string;
  memberCount: number;
};

export async function fetchInviteInfo(code: string): Promise<InviteInfo | null> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");
  const res = check(await sb.rpc("invite_info", { p_code: code }));
  const row = (res.data as Record<string, unknown>[] | null)?.[0];
  if (!row) return null;
  return {
    tripId: row.trip_id as string,
    title: row.title as string,
    city: row.city as string,
    startDate: row.start_date as string,
    endDate: row.end_date as string,
    expired: Boolean(row.expired),
    alreadyMember: Boolean(row.already_member),
    inviterName: (row.inviter_name as string | null) ?? "",
    memberCount: Number(row.member_count ?? 0),
  };
}

/** 초대 코드로 여행에 들어가기 → 데이터를 새로 불러오고 그 여행을 "지금 보는 여행"으로 */
export async function joinTrip(code: string): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error("Supabase 키가 설정되지 않았어요");
  await queue;
  const res = check(await sb.rpc("join_trip", { p_code: code }));
  const tripId = res.data as string;
  if (userId) await loadAppData(userId);
  setCurrentTrip(tripId);
  return tripId;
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
export function addPlace(tripId: string, input: PlaceInput): Place | null {
  const data = current();
  const place: Place = { id: newId(), tripId, order: nextOrder(data, tripId, input.day), ...input };
  setState({ ...data, places: [...data.places, place] });
  record({ kind: "insert", table: "places", rows: [placeToRow(place)] });
  return place;
}

/** 메모 카드 추가 (그날 맨 뒤에 붙음, 2026-12-14 HM 님). 끌어서 원하는 장소 사이로 옮겨요 */
export function addMemo(tripId: string, day: number, text: string): Place | null {
  const data = current();
  const memo: Place = {
    id: newId(),
    tripId,
    kind: "memo",
    day,
    order: nextOrder(data, tripId, day),
    name: text,
    category: "기타", // DB 칸이 비면 안 돼서 넣어 두는 값 (화면에는 안 보여요)
  };
  setState({ ...data, places: [...data.places, memo] });
  record({ kind: "insert", table: "places", rows: [placeToRow(memo)] });
  return memo;
}

/** 메모 카드 글 고치기 */
export function updateMemo(id: string, text: string) {
  const data = current();
  setState({ ...data, places: data.places.map((p) => (p.id === id ? { ...p, name: text } : p)) });
  record({ kind: "update", table: "places", id, values: { name: text } });
}

/**
 * 숙소 넣기 ([🏨 숙소] 버튼, 2026-12-13 HM 님): 체크인 날부터 맨 앞·맨 끝, 체크아웃 날은 맨 앞만
 * 예) 체크인 Day 1, 체크아웃 Day 3 → Day 1 앞·끝, Day 2 앞·끝, Day 3 앞. 시각은 넣지 않아요.
 * 맨 앞에 항공편(공항)이 있으면 그 뒤에 넣어요.
 * 한 번 고친 것으로 셈(보낼 목록 1개). 넣은 장소들을 돌려줘요 (Day 순)
 */
export function addLodging(
  tripId: string,
  lodging: Omit<PlaceInput, "day" | "category" | "time">,
  checkInDay: number,
  checkOutDay: number,
): Place[] {
  if (checkOutDay <= checkInDay) return [];
  const data = current();
  let working = [...data.places];
  const addedIds = new Set<string>();
  const dayList = (day: number) =>
    working.filter((p) => p.tripId === tripId && p.day === day).sort((a, b) => a.order - b.order);
  const isFlight = (p: Place) => /^(✈️|🛬)/u.test(p.name); // [✈️ 항공권]으로 넣은 공항
  const newLodging = (day: number, order: number): Place => {
    const place: Place = { id: newId(), tripId, day, order, category: "숙소", ...lodging };
    addedIds.add(place.id);
    return place;
  };

  // 맨 앞: 그날 맨 앞이 항공편(공항)이면 그 뒤에 (예: 간사이공항 도착 → 숙소). 사이에 끼우면 뒤 장소들 순서 번호를 다시 매겨요
  const putStart = (day: number) => {
    const list = dayList(day);
    let k = 0;
    while (k < list.length && isFlight(list[k])) k++;
    if (k === 0) {
      working.push(newLodging(day, list.length === 0 ? 0 : list[0].order - 1));
      return;
    }
    const place = newLodging(day, 0);
    const seq = [...list.slice(0, k), place, ...list.slice(k)];
    const renumbered = new Map(seq.map((p, i) => [p.id, i]));
    working = working.map((p) => (renumbered.has(p.id) ? { ...p, order: renumbered.get(p.id)! } : p));
    working.push({ ...place, order: renumbered.get(place.id)! });
  };
  const putEnd = (day: number) => {
    const list = dayList(day);
    working.push(newLodging(day, list.length === 0 ? 0 : list[list.length - 1].order + 1));
  };

  // 체크인 날부터 체크아웃 날까지 맨 앞(아침에 나서는 곳), 체크아웃 날 빼고 맨 끝(밤에 돌아오는 곳)
  // (2026-12-13 HM 님: 체크인 날도 앞뒤로)
  for (let day = checkInDay; day <= checkOutDay; day++) {
    putStart(day);
    if (day < checkOutDay) putEnd(day);
  }

  const added = working.filter((p) => addedIds.has(p.id)).sort((a, b) => a.day - b.day || a.order - b.order);
  const before = new Map(data.places.map((p) => [p.id, p.order]));
  const moved = working.filter((p) => !addedIds.has(p.id) && before.get(p.id) !== p.order);
  setState({ ...data, places: working });
  record(
    { kind: "insert", table: "places", rows: added.map(placeToRow) },
    ...moved.map((p): Op => ({ kind: "update", table: "places", id: p.id, values: { sort_order: p.order } })),
  );
  return added;
}

/**
 * 여러 장소를 Day별로 맨 앞/맨 끝에 한꺼번에 넣기 ([✈️ 항공권], 2026-12-13)
 * 한 묶음 안의 순서는 그대로 (예: 출발 공항 → 도착 공항). 보낼 목록 1개로 셈. 넣은 장소를 돌려줘요
 */
export function addPlaceBlocks(
  tripId: string,
  blocks: { day: number; where: "start" | "end"; places: Omit<PlaceInput, "day">[] }[],
): Place[] {
  const data = current();
  const working = [...data.places];
  const added: Place[] = [];
  for (const { day, where, places } of blocks) {
    if (places.length === 0) continue;
    const orders = working.filter((p) => p.tripId === tripId && p.day === day).map((p) => p.order);
    const first =
      orders.length === 0 ? 0 : where === "end" ? Math.max(...orders) + 1 : Math.min(...orders) - places.length;
    places.forEach((input, i) => {
      const place: Place = { id: newId(), tripId, day, order: first + i, ...input };
      working.push(place);
      added.push(place);
    });
  }
  if (added.length === 0) return [];
  setState({ ...data, places: working });
  record({ kind: "insert", table: "places", rows: added.map(placeToRow) });
  return added;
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
  if (place) record({ kind: "update", table: "places", id, values: placeToRow(place) });
}

/** 장소 삭제 */
export function deletePlace(id: string) {
  const data = current();
  setState({ ...data, places: data.places.filter((p) => p.id !== id) });
  record({ kind: "delete", table: "places", id });
}

/** 여러 장소의 순서 번호를 서버에 저장 (한 번 고친 것으로 셈) */
function persistPlaceOrders(changed: Place[]) {
  record(...changed.map((p): Op => ({ kind: "update", table: "places", id: p.id, values: { sort_order: p.order } })));
}

/** 다른 Day로 옮기기 (그 Day의 맨 뒤에 붙음) */
export function movePlaceToDay(id: string, day: number) {
  const data = current();
  const place = data.places.find((p) => p.id === id);
  if (!place || place.day === day) return;
  const moved = { ...place, day, order: nextOrder(data, place.tripId, day) };
  setState({ ...data, places: data.places.map((p) => (p.id === id ? moved : p)) });
  record({ kind: "update", table: "places", id, values: { day, sort_order: moved.order } });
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

/**
 * 준비물 여러 개 추가. 이미 같은 이름이 있으면 건너뜀. 추가된 개수를 돌려줌
 * - "bottom"(기본): 맨 뒤에 (기본 준비물 불러오기 — 틀의 순서 그대로)
 * - "top": 맨 위에 (입력 칸으로 직접 추가)
 */
export function addChecklistItems(tripId: string, texts: string[], where: "top" | "bottom" = "bottom"): number {
  const data = current();
  const existing = getTripChecklist(data, tripId);
  const names = new Set(existing.map((c) => c.text.trim()));
  const fresh: string[] = [];
  for (const raw of texts) {
    const text = raw.trim();
    if (text === "" || names.has(text)) continue;
    names.add(text);
    fresh.push(text);
  }
  // 맨 위면 지금 가장 작은 순서 번호보다 작게 (음수여도 괜찮아요)
  let order =
    existing.length === 0
      ? 0
      : where === "top"
        ? existing[0].order - fresh.length
        : existing[existing.length - 1].order + 1;
  const added: ChecklistItem[] = fresh.map((text) => ({ id: newId(), tripId, text, checked: false, order: order++ }));
  if (added.length > 0) {
    setState({ ...data, checklist: [...data.checklist, ...added] });
    record({ kind: "insert", table: "checklist_items", rows: added.map(checklistToRow) });
  }
  return added.length;
}

function updateChecklistItem(id: string, change: (c: ChecklistItem) => ChecklistItem) {
  const data = current();
  const checklist = data.checklist.map((c) => (c.id === id ? change(c) : c));
  setState({ ...data, checklist });
  const item = checklist.find((c) => c.id === id);
  if (item) record({ kind: "update", table: "checklist_items", id, values: { text: item.text, checked: item.checked } });
}

/**
 * 챙김 표시 켜기/끄기.
 * 담당이 '모두'나 '고른 사람들'이면 내 체크만 켜고 꺼요 (고른 사람들에 내가 없으면 안내만)
 */
export function toggleChecklistItem(id: string) {
  const data = current();
  const item = data.checklist.find((c) => c.id === id);
  if (!item) return;
  const owner = checklistOwner(data, item);
  if (owner.kind === "none" || owner.kind === "one") {
    updateChecklistItem(id, (c) => ({ ...c, checked: !c.checked }));
    return;
  }
  const me = data.me;
  if (owner.kind === "some" && !owner.ids.includes(me)) {
    showNotice("이 준비물은 고른 사람만 체크해요.", "담당을 바꾸려면 오른쪽 이름표를 눌러 주세요.");
    return;
  }
  const mine = data.checks.find((k) => k.itemId === id && k.userId === me);
  if (mine) {
    setState({ ...data, checks: data.checks.filter((k) => k.id !== mine.id) });
    record({ kind: "delete", table: "checklist_checks", id: mine.id });
  } else {
    const check: ChecklistCheck = { id: newId(), itemId: id, tripId: item.tripId, userId: me };
    setState({ ...data, checks: [...data.checks, check] });
    record({ kind: "insert", table: "checklist_checks", rows: [checkToRow(check)] });
  }
}

/** 준비물 이름 고치기 */
export function renameChecklistItem(id: string, text: string) {
  updateChecklistItem(id, (c) => ({ ...c, text: text.trim() }));
}

/**
 * 준비물 담당 정하기: 안 정함 / 한 명 / 모두 / 고른 사람들.
 * 고른 사람이 한 명뿐이면 '한 명'으로 저장해요 (체크 하나를 같이 쓰는 예전 방식)
 */
export function setChecklistOwner(id: string, owner: ChecklistOwner) {
  const data = current();
  const item = data.checklist.find((c) => c.id === id);
  if (!item) return;
  let next = owner;
  if (next.kind === "some" && next.ids.length <= 1) {
    next = next.ids.length === 1 ? { kind: "one", id: next.ids[0] } : { kind: "none" };
  }
  // 지금 멤버를 전부 골랐으면 '모두'로 (나중에 들어오는 사람도 자동으로 포함)
  if (next.kind === "some") {
    const memberIds = data.members.filter((m) => m.tripId === item.tripId).map((m) => m.userId);
    const picked = next.ids;
    if (memberIds.length >= 2 && memberIds.every((m) => picked.includes(m))) next = { kind: "all" };
  }
  const assignee = next.kind === "one" ? next.id : null;
  const all = next.kind === "all";
  const assignees = next.kind === "some" ? next.ids : [];
  setState({
    ...data,
    checklist: data.checklist.map((c) =>
      c.id === id
        ? {
            ...c,
            assignee: assignee ?? undefined,
            assignAll: all ? true : undefined,
            assignees: assignees.length > 0 ? assignees : undefined,
          }
        : c,
    ),
  });
  // assign_all·assignees 칸은 08·09 SQL 실행 뒤에만 있어서, 그 전에는 담당자만 보내요
  const values: Record<string, unknown> = data.checksReady
    ? { assignee, assign_all: all, assignees }
    : { assignee };
  record({ kind: "update", table: "checklist_items", id, values });
}

/** 준비물 삭제 */
export function deleteChecklistItem(id: string) {
  const data = current();
  // 그 준비물의 '모두' 체크는 DB가 같이 지워요 (화면에서도 같이 빼요)
  setState({
    ...data,
    checklist: data.checklist.filter((c) => c.id !== id),
    checks: data.checks.filter((k) => k.itemId !== id),
  });
  record({ kind: "delete", table: "checklist_items", id });
}

/** 준비물 여러 개 한 번에 삭제 (목록 편집). 고친 것 1개로 셈 */
export function deleteChecklistItems(ids: string[]) {
  if (ids.length === 0) return;
  const data = current();
  const gone = new Set(ids);
  setState({
    ...data,
    checklist: data.checklist.filter((c) => !gone.has(c.id)),
    checks: data.checks.filter((k) => !gone.has(k.itemId)),
  });
  record(...ids.map((id): Op => ({ kind: "delete", table: "checklist_items", id })));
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
export function addExpense(tripId: string, input: ExpenseInput): Expense | null {
  const data = current();
  const expense: Expense = { id: newId(), tripId, order: nextExpenseOrder(data, tripId, input.day), ...input };
  setState({ ...data, expenses: [...data.expenses, expense] });
  record({ kind: "insert", table: "expenses", rows: [expenseToRow(expense)] });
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
  if (expense) record({ kind: "update", table: "expenses", id, values: expenseToRow(expense) });
}

/** 지출 삭제 */
export function deleteExpense(id: string) {
  const data = current();
  setState({ ...data, expenses: data.expenses.filter((e) => e.id !== id) });
  record({ kind: "delete", table: "expenses", id });
}

/** 여행에 환율 저장 (그 통화 지출의 원화 금액이 모두 다시 계산됨) */
export function setExchangeRate(tripId: string, currency: string, rate: ExchangeRate) {
  if (!canEdit()) return;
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
  if (!canEdit()) return;
  setState({ ...current(), checklistTemplate: template });
  persistTemplate(template);
}

/** 처음 목록으로 되돌리기 (고친 목록을 지움) */
export function resetChecklistTemplate() {
  if (!canEdit()) return;
  setState({ ...current(), checklistTemplate: undefined });
  persistTemplate(null);
}

/** 지금 보는 여행 (선택된 게 없거나 지워졌으면 첫 번째 여행) */
export function getCurrentTrip(data: AppData): Trip | null {
  return data.trips.find((t) => t.id === data.currentTripId) ?? data.trips[0] ?? null;
}

// ---------- 정산 계좌 ----------

export type BankAccountInput = Pick<BankAccount, "bank" | "number" | "holder">;

const accountRow = (a: BankAccountInput) => ({ bank: a.bank, number: a.number, holder: a.holder });

/** 내 기본 정산 계좌 (없으면 undefined) */
export function getMyBankAccount(data: AppData): BankAccount | undefined {
  return data.bankAccounts.find((a) => a.userId === data.me);
}

/** 이 여행에서 내가 직접 입력한 받을 계좌 (없으면 undefined = 기본 계좌로 받기) */
export function getMyTripBankAccount(data: AppData, tripId: string): TripBankAccount | undefined {
  return data.tripBankAccounts.find((a) => a.tripId === tripId && a.userId === data.me);
}

/** 이 여행에서 그 사람이 받을 계좌: 여행별 계좌 → 기본 계좌 → 없음 */
export function receivingAccount(data: AppData, tripId: string, userId: string): BankAccount | undefined {
  return (
    data.tripBankAccounts.find((a) => a.tripId === tripId && a.userId === userId) ??
    data.bankAccounts.find((a) => a.userId === userId)
  );
}

/** 기본 정산 계좌 저장 (있으면 고치기) */
export function saveMyBankAccount(input: BankAccountInput) {
  if (!canEdit()) return;
  const data = current();
  const me = userId!;
  const account: BankAccount = { userId: me, ...input };
  setState({ ...data, bankAccounts: [...data.bankAccounts.filter((a) => a.userId !== me), account] });
  persist(async (sb) =>
    check(await sb.from("bank_accounts").upsert({ user_id: me, ...accountRow(input), updated_at: new Date().toISOString() })),
  );
}

/** 기본 정산 계좌 지우기 */
export function deleteMyBankAccount() {
  if (!canEdit()) return;
  const data = current();
  const me = userId!;
  setState({ ...data, bankAccounts: data.bankAccounts.filter((a) => a.userId !== me) });
  persist(async (sb) => check(await sb.from("bank_accounts").delete().eq("user_id", me)));
}

/** 이 여행에서 받을 계좌 정하기. null이면 기본 계좌로 받기 */
export function setMyTripBankAccount(tripId: string, input: BankAccountInput | null) {
  if (!canEdit()) return;
  const data = current();
  const me = userId!;
  const others = data.tripBankAccounts.filter((a) => !(a.tripId === tripId && a.userId === me));
  if (input === null) {
    setState({ ...data, tripBankAccounts: others });
    persist(async (sb) => check(await sb.from("trip_bank_accounts").delete().eq("trip_id", tripId).eq("user_id", me)));
    return;
  }
  setState({ ...data, tripBankAccounts: [...others, { tripId, userId: me, ...input }] });
  persist(async (sb) =>
    check(
      await sb
        .from("trip_bank_accounts")
        .upsert({ trip_id: tripId, user_id: me, ...accountRow(input), updated_at: new Date().toISOString() }),
    ),
  );
}
