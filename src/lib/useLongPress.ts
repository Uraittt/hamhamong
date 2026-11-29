"use client";

import { useRef } from "react";

const LONG_PRESS_MS = 500; // 이 시간 이상 누르고 있으면 "길게 누르기"
const MOVE_TOLERANCE = 10; // 손가락이 이만큼 움직이면 스크롤로 보고 취소

/**
 * 카드에 "탭"과 "길게 누르기"를 함께 달아주는 도구.
 * 돌려주는 값을 버튼에 그대로 펼쳐 넣으면 돼요: <button {...pressHandlers}>
 */
export function useLongPress(onLongPress: () => void, onTap: () => void) {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const longPressed = useRef(false); // 길게 눌렀으면 손을 뗄 때의 "탭"은 무시

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    start.current = null;
  };

  return {
    onPointerDown: (e: React.PointerEvent) => {
      longPressed.current = false;
      start.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => {
        longPressed.current = true;
        onLongPress();
      }, LONG_PRESS_MS);
    },
    onPointerMove: (e: React.PointerEvent) => {
      const s = start.current;
      if (!s) return;
      if (Math.abs(e.clientX - s.x) > MOVE_TOLERANCE || Math.abs(e.clientY - s.y) > MOVE_TOLERANCE) {
        cancel();
      }
    },
    onPointerUp: cancel,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onClick: () => {
      if (longPressed.current) {
        longPressed.current = false;
        return;
      }
      onTap();
    },
    // 길게 누를 때 뜨는 브라우저 기본 메뉴(복사 등) 막기
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
