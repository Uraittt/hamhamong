"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";

const TAB_BAR_HEIGHT = 64; // 하단 탭 높이 (목록이 보이는 칸의 아래 끝)

export type ScheduleScroll = {
  stuck: boolean; // 맨 위 고정 영역이 화면 위에 붙어 있는지 (= 목록을 내렸는지)
  stuckCount: number; // 붙은 횟수 (붙을 때마다 1씩 늘어남 → "이번에 붙은 동안"을 구분할 때 씀)
  day: number | null; // 붙어 있을 때, 지금 보고 있는 Day
  focusId: string | null; // 붙어 있을 때, 목록 가운데쯤 보이는 장소
};

/**
 * 일정 탭 스크롤 따라가기
 * - 고정 영역(stickyRef)이 위에 붙었는지
 * - 붙어 있으면: 보이는 칸 가운데에 가장 가까운 장소 카드 = 지도가 따라갈 장소, 그 카드의 Day = 지금 Day
 *   (보이는 카드가 없으면 고정 영역 바로 아래를 지나간 마지막 Day 칸)
 * Day 칸은 data-day-section="N", 장소 카드는 data-place-id(위치가 있으면 data-located) 로 찾음
 */
export function useScheduleScroll(stickyRef: RefObject<HTMLElement | null>, enabled: boolean, version: unknown) {
  const [state, setState] = useState<ScheduleScroll>({ stuck: false, stuckCount: 0, day: null, focusId: null });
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
        const middle = (rect.bottom + viewBottom) / 2;

        // 1) 보이는 칸(고정 영역 아래 ~ 하단 탭 위)의 가운데에 가장 가까운 장소 카드 → 그 카드의 Day
        //    (위치가 있는 카드만: 위치 없는 장소를 볼 때 지도가 갑자기 전체로 바뀌지 않게)
        let best = Infinity;
        for (const sec of sections) {
          sec.querySelectorAll<HTMLElement>("[data-place-id][data-located]").forEach((card) => {
            const r = card.getBoundingClientRect();
            if (r.bottom <= rect.bottom || r.top >= viewBottom) return;
            const distance = Math.abs((r.top + r.bottom) / 2 - middle);
            if (distance < best) {
              best = distance;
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

      setState((prev) =>
        prev.stuck === stuck && prev.day === day && prev.focusId === focusId
          ? prev
          : { stuck, stuckCount: prev.stuckCount + (stuck && !prev.stuck ? 1 : 0), day, focusId },
      );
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
    (day: number) => {
      const sticky = stickyRef.current;
      const section = document.querySelector<HTMLElement>(`[data-day-section="${day}"]`);
      if (!sticky || !section) return;
      lockRef.current = day;
      const stickyTop = parseFloat(getComputedStyle(sticky).top) || 0;
      // 아직 안 붙었으면 붙으면서 지도가 접히는데, 그만큼 아래 내용도 같이 올라오므로 계산은 같아요
      const target = section.getBoundingClientRect().top + window.scrollY - stickyTop - sticky.offsetHeight - 8;
      window.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
      measureRef.current();
    },
    [stickyRef],
  );

  return { ...state, goToDay };
}
