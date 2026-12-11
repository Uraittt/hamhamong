"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// 일정의 장소 카드를 ≡ 손잡이로 끌어서 순서 바꾸기 (라이브러리 없이 직접 만듦)
//
// 움직이는 방법
//  1) 손잡이를 누르면: 그날 카드들의 위치를 목록(ol) 기준으로 재 둬요
//  2) 끄는 동안: 잡은 카드는 손가락을 따라 움직이고, 지나친 카드들은 한 칸씩 비켜요
//     (위치는 "목록 맨 위에서 몇 px"로 계산해서, 화면이 스크롤되거나 지도가 접혀도 어긋나지 않아요)
//  3) 화면 위·아래 끝에 가까이 가면 저절로 스크롤
//  4) 놓으면 새 순서를 onDrop으로 알려 줘요 (그대로면 아무것도 안 함)

const EDGE = 72; // 화면 끝에서 이만큼 안쪽부터 저절로 스크롤
const MAX_SPEED = 14; // 한 번(약 1/60초)에 스크롤하는 최대 px

type Card = { id: string; top: number; height: number }; // top: 목록 맨 위 기준

type Session = {
  day: number;
  list: HTMLElement;
  cards: Card[];
  from: number; // 잡은 카드의 원래 순서
  pointerId: number;
  startY: number; // 누른 곳 (목록 기준)
  clientY: number; // 지금 손가락 위치 (화면 기준)
  topLimit: number; // 이 위로는 고정 영역(Day 버튼·지도)이 가려요
};

export type DragView = {
  day: number;
  id: string; // 잡은 카드
  dy: number; // 잡은 카드가 원래 자리에서 움직인 거리
  to: number; // 놓으면 들어갈 순서
  shiftOf: (id: string) => number; // 다른 카드가 비켜야 하는 거리
};

export function useDragReorder(onDrop: (day: number, ids: string[]) => void, topLimitOf: () => number) {
  const session = useRef<Session | null>(null);
  const frame = useRef<number | null>(null);
  const [view, setView] = useState<DragView | null>(null);
  const dropRef = useRef(onDrop);
  const limitRef = useRef(topLimitOf);
  useEffect(() => {
    dropRef.current = onDrop;
    limitRef.current = topLimitOf;
  });

  // 지금 손가락 위치로 잡은 카드 위치와 들어갈 자리 계산
  const compute = useCallback((): DragView | null => {
    const s = session.current;
    if (!s) return null;
    const listTop = s.list.getBoundingClientRect().top;
    const y = s.clientY - listTop; // 목록 기준 손가락 위치
    const me = s.cards[s.from];
    const first = s.cards[0];
    const last = s.cards[s.cards.length - 1];
    // 목록 밖으로 너무 멀리 끌리지 않게
    // (맨 끝 카드를 반쯤 넘어설 수 있게 여유를 둬요)
    const minDy = first.top - me.top - me.height / 2;
    const maxDy = last.top + last.height - (me.top + me.height) + me.height / 2;
    const dy = Math.max(minDy, Math.min(maxDy, y - s.startY));
    const center = me.top + dy + me.height / 2;
    let to = 0;
    s.cards.forEach((c, i) => {
      if (i !== s.from && c.top + c.height / 2 < center) to++;
    });
    // 비키는 거리: 원래 자리 바로 옆 카드까지의 간격 (사이의 거리 줄 포함)
    const down = s.from < s.cards.length - 1 ? s.cards[s.from + 1].top - me.top : 0;
    const up = s.from > 0 ? me.top - s.cards[s.from - 1].top : 0;
    const index = new Map(s.cards.map((c, i) => [c.id, i]));
    const shiftOf = (id: string) => {
      const i = index.get(id);
      if (i === undefined || i === s.from) return 0;
      if (to > s.from && i > s.from && i <= to) return -down;
      if (to < s.from && i >= to && i < s.from) return up;
      return 0;
    };
    return { day: s.day, id: me.id, dy, to, shiftOf };
  }, []);

  // 손가락을 따라가는 반복 (화면이 그려질 때마다 한 번)
  const loopRef = useRef<() => void>(() => {});
  useEffect(() => {
    loopRef.current = () => {
      const s = session.current;
      if (!s) return;
      // 화면 끝 가까이면 저절로 스크롤
      const bottomLimit = window.innerHeight - 64 - EDGE; // 64 = 하단 탭
      let speed = 0;
      if (s.clientY < s.topLimit + EDGE) speed = -Math.min(1, (s.topLimit + EDGE - s.clientY) / EDGE);
      else if (s.clientY > bottomLimit) speed = Math.min(1, (s.clientY - bottomLimit) / EDGE);
      if (speed !== 0) window.scrollBy(0, Math.round(speed * MAX_SPEED));
      setView(compute());
      frame.current = requestAnimationFrame(() => loopRef.current());
    };
  }, [compute]);

  const finish = useCallback(
    (commit: boolean) => {
      const s = session.current;
      if (!s) return;
      const result = compute();
      session.current = null;
      if (frame.current !== null) cancelAnimationFrame(frame.current);
      frame.current = null;
      document.body.style.userSelect = "";
      setView(null);
      if (commit && result && result.to !== s.from) {
        const ids = s.cards.map((c) => c.id);
        const [moved] = ids.splice(s.from, 1);
        ids.splice(result.to, 0, moved);
        dropRef.current(s.day, ids);
      }
    },
    [compute],
  );

  // 손잡이에 붙이는 함수: onPointerDown={(e) => start(e, day, placeId)}
  const start = useCallback(
    (e: React.PointerEvent<HTMLElement>, day: number, id: string) => {
      if (session.current || (e.pointerType === "mouse" && e.button !== 0)) return;
      const list = e.currentTarget.closest("ol");
      if (!list) return;
      const listTop = list.getBoundingClientRect().top;
      const cards: Card[] = [...list.querySelectorAll<HTMLElement>(":scope > [data-place-id]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.dataset.placeId!, top: r.top - listTop, height: r.height };
      });
      const from = cards.findIndex((c) => c.id === id);
      if (from < 0 || cards.length < 2) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      document.body.style.userSelect = "none";
      session.current = {
        day,
        list,
        cards,
        from,
        pointerId: e.pointerId,
        startY: e.clientY - listTop,
        clientY: e.clientY,
        topLimit: limitRef.current(),
      };
      setView(compute());
      frame.current = requestAnimationFrame(() => loopRef.current());
    },
    [compute],
  );

  const move = useCallback((e: React.PointerEvent<HTMLElement>) => {
    const s = session.current;
    if (!s || e.pointerId !== s.pointerId) return;
    s.clientY = e.clientY;
  }, []);

  const end = useCallback(
    (e: React.PointerEvent<HTMLElement>) => {
      if (session.current?.pointerId === e.pointerId) finish(e.type === "pointerup");
    },
    [finish],
  );

  // 화면을 벗어나면 끌기 취소
  useEffect(() => () => finish(false), [finish]);

  return { view, handlers: { start, move, end } };
}
