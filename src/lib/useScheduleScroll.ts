"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { MAP_COLLAPSED_HEIGHT } from "@/components/map/TripMap";

const TAB_BAR_HEIGHT = 64; // 하단 탭 높이 (목록이 보이는 칸의 아래 끝)

export type ScheduleScroll = {
  stuck: boolean; // 맨 위 고정 영역이 화면 위에 붙어 있는지 (= 목록을 내렸는지)
  stuckCount: number; // 붙은 횟수 (붙을 때마다 1씩 늘어남 → "이번에 붙은 동안"을 구분할 때 씀)
  day: number | null; // 붙어 있을 때, 지금 보고 있는 Day
  focusId: string | null; // 붙어 있을 때, 지도 바로 아래에 처음 보이는 장소
  bottomSpace: number; // 목록 맨 아래에 둘 빈칸 (px): 마지막 Day 카드도 지도 바로 아래까지 올라올 수 있게
};

/**
 * 맨 아래 빈칸 계산 (2026-12-12 HM 님: 마지막 날 첫 카드가 지도 아래로 안 와서 핀이 안 따라감)
 * - 마지막 "위치 있는 장소 카드"가 접힌 지도 바로 아래까지, 마지막 Day 칸이 [Day 버튼] 위치까지 올라올 수 있을 만큼
 * - 지도 높이와 상관없는 "카드 → 페이지 끝" 거리로 재서, 지도가 접히는 중에 재도 값이 같아요
 */
function measureBottomSpace(sticky: HTMLElement, stickyTop: number): number {
  const spacer = document.querySelector<HTMLElement>("[data-schedule-spacer]");
  const sections = document.querySelectorAll<HTMLElement>("[data-day-section]");
  if (!spacer || sections.length === 0) return 0;
  const toDoc = (el: Element) => el.getBoundingClientRect().top + window.scrollY;

  // 올라와야 하는 기준선(문서 위치): 마지막 Day 칸 제목(-8px), 마지막 위치 있는 카드 중 더 아래쪽
  let anchor = toDoc(sections[sections.length - 1]) - 8;
  const cards = document.querySelectorAll<HTMLElement>("[data-day-section] [data-place-id][data-located]");
  if (cards.length > 0) anchor = Math.max(anchor, toDoc(cards[cards.length - 1]));

  // 기준선 → 페이지 끝 거리 (지금 깔린 빈칸은 뺌)
  //  = 기준선 → 빈칸 위 + 빈칸 아래 것들(목록 아래 여백, 목록 다음 칸들, 하단 탭 자리)
  //  (페이지 끝 위치를 바로 재지 않는 이유: 내용이 짧으면 화면 높이만큼 늘어난 끝이 잡혀서)
  const padBottom = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).paddingBottom) || 0 : 0);
  const main = spacer.parentElement;
  let tail = padBottom(main) + padBottom(main?.parentElement ?? null);
  for (let el = main?.nextElementSibling; el; el = el.nextElementSibling) {
    const pos = getComputedStyle(el).position;
    if (pos !== "fixed" && pos !== "absolute") tail += (el as HTMLElement).offsetHeight;
  }
  const below = toDoc(spacer) - anchor + tail;

  // 지도가 접혔을 때 고정 영역 아래 끝 (화면 위치)
  const map = sticky.querySelector<HTMLElement>("[data-map-box]");
  const stuckBottom = stickyTop + sticky.offsetHeight - (map?.offsetHeight ?? 0) + (map ? MAP_COLLAPSED_HEIGHT : 0);

  // 기준선이 stuckBottom에 왔을 때 페이지 끝이 화면 아래 끝(innerHeight)까지 닿아야 해요
  return Math.max(0, Math.ceil(window.innerHeight - stuckBottom - below));
}

/**
 * 일정 탭 스크롤 따라가기
 * - 고정 영역(stickyRef)이 위에 붙었는지
 * - 붙어 있으면: 지도 바로 아래에 처음 보이는 장소 카드 = 지도가 따라갈 장소, 그 카드의 Day = 지금 Day
 *   (보이는 카드가 없으면 고정 영역 바로 아래를 지나간 마지막 Day 칸)
 * Day 칸은 data-day-section="N", 장소 카드는 data-place-id(위치가 있으면 data-located) 로 찾음
 */
export function useScheduleScroll(stickyRef: RefObject<HTMLElement | null>, enabled: boolean, version: unknown) {
  const [state, setState] = useState<ScheduleScroll>({
    stuck: false,
    stuckCount: 0,
    day: null,
    focusId: null,
    bottomSpace: 0,
  });
  const lockRef = useRef<number | null>(null); // Day 버튼으로 이동하는 동안은 그 Day로 고정
  const measureRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    // 브라우저의 "스크롤 위치 붙잡기"를 끔: 지도가 접힐 때 화면을 되돌려 놓으면 접힘↔펼침이 반복될 수 있어서
    const prevAnchor = root.style.overflowAnchor;
    root.style.overflowAnchor = "none";

    let frame = 0;
    const measure = () => {
      frame = 0;
      const sticky = stickyRef.current;
      if (!sticky) return;
      const stickyTop = parseFloat(getComputedStyle(sticky).top) || 0;
      const rect = sticky.getBoundingClientRect();
      const stuck = rect.top <= stickyTop + 0.5;

      let day: number | null = null;
      let focusId: string | null = null;
      if (stuck) {
        const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-day-section]"));
        const viewBottom = window.innerHeight - TAB_BAR_HEIGHT;

        // 1) 지도(고정 영역) 바로 아래에 처음 보이는 장소 카드 → 그 카드의 Day (2026-12-12 HM 님)
        //    카드가 절반 넘게 지도 밑으로 가려지면 다음 카드로 넘어가요
        //    (위치가 있는 카드만: 위치 없는 장소를 볼 때 지도가 갑자기 전체로 바뀌지 않게)
        let best = Infinity;
        for (const sec of sections) {
          sec.querySelectorAll<HTMLElement>("[data-place-id][data-located]").forEach((card) => {
            const r = card.getBoundingClientRect();
            if ((r.top + r.bottom) / 2 < rect.bottom || r.top >= viewBottom) return;
            if (r.top < best) {
              best = r.top;
              focusId = card.dataset.placeId ?? null;
              day = Number(sec.dataset.daySection);
            }
          });
        }
        // 2) 보이는 카드가 없으면: 고정 영역 바로 아래를 지나간 마지막 Day 칸
        if (day === null) {
          for (const sec of sections) {
            if (day === null || sec.getBoundingClientRect().top <= rect.bottom + 12) day = Number(sec.dataset.daySection);
          }
        }
        // Day 버튼으로 이동하는 중이면 그 Day (손으로 스크롤하면 풀림)
        if (lockRef.current !== null && lockRef.current !== day) {
          day = lockRef.current;
          focusId = null;
        }
      }

      const space = measureBottomSpace(sticky, stickyTop);

      setState((prev) => {
        // 빈칸은 1px 넘게 달라질 때만 바꿔요 (소수점 차이로 계속 다시 그리지 않게)
        const bottomSpace = Math.abs(prev.bottomSpace - space) > 1 ? space : prev.bottomSpace;
        return prev.stuck === stuck &&
          prev.day === day &&
          prev.focusId === focusId &&
          prev.bottomSpace === bottomSpace
          ? prev
          : { stuck, stuckCount: prev.stuckCount + (stuck && !prev.stuck ? 1 : 0), day, focusId, bottomSpace };
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measureRef.current = schedule;
    // 손으로 스크롤을 시작하면 버튼으로 고른 Day 고정을 풀어요
    const release = () => {
      if (lockRef.current === null) return;
      lockRef.current = null;
      schedule();
    };

    schedule();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    window.addEventListener("touchstart", release, { passive: true });
    window.addEventListener("wheel", release, { passive: true });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      window.removeEventListener("touchstart", release);
      window.removeEventListener("wheel", release);
      root.style.overflowAnchor = prevAnchor;
    };
  }, [enabled, stickyRef]);

  // 장소가 추가·삭제되면 다시 재기
  useEffect(() => {
    measureRef.current();
  }, [version]);

  /** Day 버튼을 눌렀을 때: 그 Day 칸이 고정 영역 바로 아래에 오도록 스크롤 */
  const goToDay = useCallback(
    (day: number, smooth = true) => {
      const sticky = stickyRef.current;
      const section = document.querySelector<HTMLElement>(`[data-day-section="${day}"]`);
      if (!sticky || !section) return;
      lockRef.current = day;
      const stickyTop = parseFloat(getComputedStyle(sticky).top) || 0;
      // 아직 안 붙었으면 붙으면서 지도가 접히는데, 그만큼 아래 내용도 같이 올라오므로 계산은 같아요
      const target = section.getBoundingClientRect().top + window.scrollY - stickyTop - sticky.offsetHeight - 8;
      window.scrollTo({ top: Math.max(0, target), behavior: smooth ? "smooth" : "instant" });
      measureRef.current();
    },
    [stickyRef],
  );

  /** Day 버튼 이동이 아닌 다른 이유로 스크롤을 옮길 때(맨 위로·보던 자리로): 버튼으로 고른 Day 고정을 풀어요 */
  const releaseDayLock = useCallback(() => {
    lockRef.current = null;
    measureRef.current();
  }, []);

  return { ...state, goToDay, releaseDayLock };
}
