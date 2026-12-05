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
  createdAt: string; // 만든 시각 (자동)
  updatedAt: string; // 마지막 수정 시각 (자동)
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

export const PLACE_CATEGORIES = ["관광", "맛집", "카페", "숙소"] as const;
export type PlaceCategory = (typeof PLACE_CATEGORIES)[number];

/** 일정표의 장소 한 줄 */
export type Place = {
  id: string;
  tripId: string;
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
};

/** 지출 한 건 (가계부 기능 단계에서 사용) */
export type Expense = {
  id: string;
  tripId: string;
  title: string;
  amount: number;
  paidBy: "나" | "하영" | "같이";
  date?: string;
  memo?: string;
};

/** 기본 준비물 목록 ([기본 준비물 불러오기]에 쓰는 틀) */
export type ChecklistTemplate = {
  overseas: string[]; // 해외 여행만
  domestic: string[]; // 국내 여행만
  common: string[]; // 모든 여행
};

/** 브라우저(localStorage)에 통째로 저장하는 묶음 */
export type AppData = {
  version: 1;
  currentTripId: string | null; // 일정·준비물·가계부 탭이 보여줄 여행
  trips: Trip[];
  places: Place[];
  checklist: ChecklistItem[];
  expenses: Expense[];
  checklistTemplate?: ChecklistTemplate; // 사용자가 고친 기본 준비물 (없으면 앱의 기본값)
};
