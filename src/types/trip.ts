// 앱이 저장하는 정보의 "모양" 정의 (docs/데이터구조.md와 같은 내용)

/** 여행 하나 */
export type Trip = {
  id: string;
  title: string; // 여행 이름
  city: string; // 도시
  startDate: string; // 시작일 "YYYY-MM-DD"
  endDate: string; // 종료일 "YYYY-MM-DD"
  createdAt: string; // 만든 시각 (자동)
  updatedAt: string; // 마지막 수정 시각 (자동)
};

/** 여행 만들기·수정 화면에서 사람이 직접 입력하는 부분 */
export type TripInput = Pick<Trip, "title" | "city" | "startDate" | "endDate">;

/** 일정표의 장소 한 줄 (일정 기능 단계에서 사용) */
export type Place = {
  id: string;
  tripId: string;
  day: number;
  order: number;
  name: string;
  category: "관광" | "맛집" | "카페" | "숙소";
  time?: string;
  memo?: string;
  mapUrl?: string;
};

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

/** 브라우저(localStorage)에 통째로 저장하는 묶음 */
export type AppData = {
  version: 1;
  currentTripId: string | null; // 일정·준비물·가계부 탭이 보여줄 여행
  trips: Trip[];
  places: Place[];
  checklist: ChecklistItem[];
  expenses: Expense[];
};
