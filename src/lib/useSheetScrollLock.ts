"use client";

import { useEffect, type RefObject } from "react";

/** 이 요소가 세로로 스크롤할 수 있는지 (내용이 넘치고 overflow-y가 auto/scroll) */
function canScroll(el: HTMLElement): boolean {
  const { overflowY } = window.getComputedStyle(el);
  return (overflowY === "auto" || overflowY === "scroll") && el.scrollHeight > el.clientHeight + 1;
}

/**
 * 아래에서 올라오는 팝업(시트)이 떠 있는 동안 뒤 화면이 움직이지 않게 막아요.
 * - 페이지 스크롤 막기 (html overflow: hidden)
 * - 아이폰 사파리는 그것만으로는 손가락으로 끌면 뒤가 움직여서,
 *   팝업 안에서 손가락을 끌 때 "스크롤할 수 있는 목록 안"이 아니면 끌기를 막아요
 * - 목록 끝에서 더 끌어도 뒤로 넘어가지 않게 하는 건 목록의 overscroll-contain이 맡아요
 *
 * 쓰는 법: 팝업 맨 바깥 요소에 ref를 달고 useSheetScrollLock(ref)
 */
export function useSheetScrollLock(ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = document.documentElement;
    const prevOverflow = root.style.overflow;
    root.style.overflow = "hidden";

    const sheet = ref.current;
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1) return; // 두 손가락 확대는 그대로
      let el = e.target instanceof HTMLElement ? e.target : null;
      while (el && el !== sheet) {
        if (canScroll(el)) return; // 팝업 안 목록은 스크롤 가능
        el = el.parentElement;
      }
      e.preventDefault();
    };
    sheet?.addEventListener("touchmove", onTouchMove, { passive: false });

    return () => {
      root.style.overflow = prevOverflow;
      sheet?.removeEventListener("touchmove", onTouchMove);
    };
  }, [ref]);
}
