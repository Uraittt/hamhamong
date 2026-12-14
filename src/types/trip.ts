// 앱이 저장하는 정보의 "모양" 정의 (docs/데이터구조.md와 같은 내용)

/** 여행 하나 */
export type Trip = {
  id: string;
  title: string; // 여행 이름
  city: string; // 도시 이름
  cityId?: string; // 도시 목록(src/data/cities.ts)에서 고른 경우 그 도시의 id
  country?: string; // 나라 (직접 입력한 해외 도시는 없음)
  isDomestic?: boolean; // 국내 여행인지 → 지도 단계에서 구글맵/국내 지도 고르는 기준
  cityCenter?: { lat: number; lng: number }; // 도시 중심 좌표 (목록에서 고른 경우만)
  startDate: string; // 시작일 "YYYY-MM-DD"
  endDate: string; // 종료일 "YYYY-MM-DD"
  exchangeRates?: Record<string, ExchangeRate>; // 가계부 환율 (통화 코드별)
  createdBy?: string; // 만든 사람 계정 id (여행 지우기는 만든 사람만 가능)
  createdAt: string; // 만든 시각 (자동)
  updatedAt: string; // 마지막 수정 시각 (자동)
};

/** 외화 1단위가 몇 원인지 (예: JPY → 9.03) */
export type ExchangeRate = {
  krw: number;
  date: string; // 기준 날짜 "YYYY-MM-DD"
  source: "auto" | "manual"; // 자동으로 받았는지, 직접 넣었는지
};

/** 여행 만들기·수정 화면에서 사람이 직접 입력하는 부분 */
export type TripInput = Pick<
  Trip,
  "title" | "city" | "cityId" | "country" | "isDomestic" | "cityCenter" | "startDate" | "endDate"
>;

/** 영업 시간 한 구간. "HH:mm". 닫는 시간이 여는 시간보다 이르면 다음날까지 영업 (예: 18:00–02:00) */
export type TimeRange = { open: string; close: string };

/** 요일별 영업시간: [일, 월, 화, 수, 목, 금, 토]. 빈 목록 [] = 그 요일 휴무 */
export type WeeklyHours = TimeRange[][];

// 쇼핑·기타는 2026-12-12 추가 (DB: 10_장소카테고리.sql)
export const PLACE_CATEGORIES = ["관광", "맛집", "카페", "숙소", "쇼핑", "기타"] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

/** 일정표의 장소 한 줄 (메모 카드도 같은 모양으로 저장) */
export type Place = {
  id: string;
  tripId: string;
  kind?: "memo"; // "memo"면 메모 카드: name에 메모 글, 위치·시간 없음 (DB: 11_메모카드.sql). 없으면 보통 장소
  day: number; // 며칠째인지 (1부터). 여행 기간보다 크면 "날짜 미정"으로 표시
  order: number; // 같은 날 안에서의 순서
  name: string;
  category: PlaceCategory;
  time?: string; // "HH:mm"
  memo?: string;
  mapUrl?: string;
  lat?: number; // 위도 (지도 단계에서 장소 검색으로 채움)
  lng?: number; // 경도
  hours?: WeeklyHours; // 정기 영업시간 (모르면 없음)
  hoursSource?: "google" | "manual"; // 구글에서 받아왔는지, 직접 입력했는지
};

/** 장소 추가·수정 화면에서 사람이 직접 입력하는 부분 */
export type PlaceInput = Pick<
  Place,
  "day" | "name" | "category" | "time" | "memo" | "mapUrl" | "lat" | "lng" | "hours" | "hoursSource"
>;

/** 준비물 한 개 (준비물 기능 단계에서 사용) */
export type ChecklistItem = {
  id: string;
  tripId: string;
  text: string;
  checked: boolean;
  order: number;
  assignee?: string; // 담당자 계정 id (없으면 "안 정함")
  assignAll?: boolean; // 담당 = 모두. 켜져 있으면 checked 대신 사람마다 체크(ChecklistCheck)
  assignees?: string[]; // 담당 = 고른 사람들(계정 id). 있으면 그 사람들만 각자 체크(ChecklistCheck)
};

/** '모두' 준비물을 한 사람이 챙겼다는 표시 (한 사람에 하나) */
export type ChecklistCheck = {
  id: string;
  itemId: string; // 어떤 준비물
  tripId: string;
  userId: string; // 누가 챙겼는지
};

/** 여행을 함께하는 사람 한 명 (trip_members + profiles 이름) */
export type TripMember = {
  tripId: string;
  userId: string; // 계정 id
  role: "owner" | "member"; // owner = 여행을 만든 사람
  displayName: string; // 화면 이름. 못 불러왔으면 ""
  joinedAt: string;
};

/** 지출 한 건 */
export const EXPENSE_CATEGORIES = ["식비", "교통", "숙소", "쇼핑", "관광", "기타"] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export type Expense = {
  id: string;
  tripId: string;
  title: string; // 항목 이름
  amount: number; // 실제 쓴 금액 (그 통화 기준)
  currency: string; // 통화 코드 (KRW, JPY …)
  category: ExpenseCategory;
  paidBy: string; // 낸 사람: 계정 id (아직 아무도 안 들어온 여행에선 이름 "하영"일 수 있음)
  splitAmong: string[]; // 몫을 나눌 사람들 (paidBy와 같은 방식). 이 사람들끼리 1/N
  day: number; // 0 = 여행 전, 1 = Day 1 …
  order: number; // 같은 날 안에서 넣은 순서
  memo?: string;
};

/** 지출 추가·수정 화면에서 입력하는 부분 */
export type ExpenseInput = Omit<Expense, "id" | "tripId" | "order">;

/** 정산 때 돈을 받을 계좌 */
export type BankAccount = {
  userId: string; // 계좌 주인 (계정 id)
  bank: string; // 은행 이름 (예: 카카오뱅크)
  number: string; // 계좌번호 (숫자와 - 만)
  holder: string; // 예금주
};

/** 이 여행에서만 받을 계좌 (직접 입력). 없으면 기본 계좌로 받아요 */
export type TripBankAccount = BankAccount & { tripId: string };

/** 기본 준비물 목록 ([기본 준비물 불러오기]에 쓰는 틀) */
export type ChecklistTemplate = {
  overseas: string[]; // 해외 여행만
  domestic: string[]; // 국내 여행만
  common: string[]; // 모든 여행
};

/** 앱이 들고 있는 데이터 묶음 (로그인하면 Supabase에서 불러옴) */
export type AppData = {
  version: 1;
  me: string; // 지금 로그인한 사람의 계정 id
  currentTripId: string | null; // 일정·준비물·가계부 탭이 보여줄 여행
  trips: Trip[];
  places: Place[];
  checklist: ChecklistItem[];
  expenses: Expense[];
  members: TripMember[]; // 내 여행들의 멤버 명단
  checklistTemplate?: ChecklistTemplate; // 사용자가 고친 기본 준비물 (없으면 앱의 기본값)
  bankAccounts: BankAccount[]; // 기본 정산 계좌: 내 것 + 함께 여행하는 사람 것
  tripBankAccounts: TripBankAccount[]; // 여행별 받을 계좌 (내 여행들)
  bankReady: boolean; // 정산 계좌 표가 DB에 있는지 (06_정산계좌.sql 실행 전이면 false)
  checks: ChecklistCheck[]; // '모두' 준비물의 사람별 체크 (내 여행들)
  checksReady: boolean; // '모두' 담당을 쓸 수 있는지 (08_준비물모두.sql 실행 전이면 false)
  memosReady: boolean; // 일정 메모 카드를 쓸 수 있는지 (11_메모카드.sql 실행 전이면 false)
};
