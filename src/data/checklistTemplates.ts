// 앱이 처음 제공하는 기본 준비물 목록
// 사용자가 [기본 준비물 편집]에서 고치면 저장소의 checklistTemplate이 이 값을 대신해요.
// [처음 목록으로 되돌리기]를 누르면 다시 이 값으로 돌아와요.

import type { ChecklistTemplate } from "@/types/trip";

export const DEFAULT_CHECKLIST_TEMPLATE: ChecklistTemplate = {
  overseas: [
    "여권",
    "항공권(e티켓)",
    "숙소 예약 확인서",
    "돼지코(멀티 어댑터)",
    "환전한 돈·해외 결제 카드",
    "유심·eSIM",
    "여행자 보험",
  ],
  domestic: ["신분증", "교통카드"],
  common: ["충전기", "보조배터리", "상비약", "세면도구", "선크림", "속옷", "양말", "잠옷", "우산"],
};

/** 이 여행에 맞는 기본 준비물 (국내/해외 전용 → 공통 순서) */
export function templateItems(template: ChecklistTemplate, domestic: boolean): string[] {
  return [...(domestic ? template.domestic : template.overseas), ...template.common];
}
