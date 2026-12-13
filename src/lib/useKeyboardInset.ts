"use client";

import { useEffect, useState } from "react";

/**
 * 휴대폰 키패드가 올라와 있을 때, 화면 아래에서 키패드가 가린 높이(px)와 보이는 높이
 * - 아이폰은 키패드가 화면 위를 덮어서, 아래에 붙은 팝업(시트)의 아랫부분이 가려져요
 * - 시트를 이만큼 위로 올리고(bottom) 보이는 높이 안으로 줄이면, 가려진 목록도 끌어서 볼 수 있어요
 * visualViewport(브라우저가 알려주는 "지금 보이는 부분")로 재요. 키패드가 없으면 inset 0
 */
export function useKeyboardInset(): { inset: number; visibleHeight: number | null } {
  const [state, setState] = useState<{ inset: number; visibleHeight: number | null }>({
    inset: 0,
    visibleHeight: null,
  });
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const update = () => {
      const inset = Math.max(0, Math.round(window.innerHeight - (vv.height + vv.offsetTop)));
      const visibleHeight = Math.round(vv.height);
      setState((prev) => (prev.inset === inset && prev.visibleHeight === visibleHeight ? prev : { inset, visibleHeight }));
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
    };
  }, []);
  return state;
}
