"use client";

import { useEffect, useRef, useState } from "react";
import SparkleIcon from "@/components/ai/SparkleIcon";
import { useSheetScrollLock } from "@/lib/useSheetScrollLock";

export type ChatScreen = "schedule" | "checklist" | "budget";

type Message =
  | { id: number; role: "user"; text: string }
  | { id: number; role: "ai"; text: string; sample?: ChatScreen };

// 화면마다 맨 앞에 보여줄 예시 문장 (지금 보는 화면 것이 먼저)
const examples: Record<ChatScreen, string> = {
  schedule: "Day 2 점심에 라멘집 추가해줘",
  checklist: "준비물에 보조배터리랑 우산 넣어줘",
  budget: "오늘 택시비 3만원 내가 냈어",
};

const screenName: Record<ChatScreen, string> = {
  schedule: "일정",
  checklist: "준비물",
  budget: "가계부",
};

/**
 * 쓴 문장이 일정·준비물·가계부 중 무엇에 가까운지 대충 짐작해요.
 * (AI가 연결되기 전, 어떤 모양의 미리보기를 보여줄지 고르는 용도일 뿐이에요)
 */
function guessKind(text: string, fallback: ChatScreen): ChatScreen {
  if (/\d\s*(원|만|천|엔|달러|유로|바트|동)|\$|썼|냈|결제|계산/.test(text)) return "budget";
  if (/준비물|챙기|챙겨|가져가|사야/.test(text)) return "checklist";
  if (/day|일정|일차|점심|저녁|아침|방문|가자|가고/i.test(text)) return "schedule";
  return fallback;
}

/**
 * AI 도우미 대화창 (아래에서 올라오는 창).
 * 지금은 화면만 있어요: 보내면 "아직 연결 전" 안내와 함께,
 * 연결되면 어떻게 보일지 미리보기 예시를 보여줘요. 아무것도 저장하지 않아요.
 */
export default function AiChatSheet({
  screen,
  tripTitle,
  onClose,
}: {
  screen: ChatScreen;
  tripTitle: string;
  onClose: () => void;
}) {
  // 팝업이 떠 있는 동안 뒤 화면이 움직이지 않게
  const sheetRef = useRef<HTMLDivElement>(null);
  useSheetScrollLock(sheetRef);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 0,
      role: "ai",
      text: `안녕하세요! "${tripTitle}" 여행에 넣고 싶은 걸 편하게 말해 주세요. 일정·준비물·가계부로 정리해 드릴게요.`,
    },
  ]);
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const nextId = useRef(1);

  // 창이 열려 있는 동안 뒤 화면이 같이 스크롤되지 않게 + Esc로 닫기
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // 새 말풍선이 생기면 맨 아래로
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const send = (raw: string) => {
    const text = raw.trim();
    if (text === "") return;
    const kind = guessKind(text, screen);
    setMessages((prev) => [
      ...prev,
      { id: nextId.current++, role: "user", text },
      {
        id: nextId.current++,
        role: "ai",
        text: "아직 AI가 연결되지 않았어요. 연결되면 아래처럼 정리해서 보여드리고, [확인]을 눌러야 저장돼요.",
        sample: kind,
      },
    ]);
    setDraft("");
  };

  const order: ChatScreen[] = [screen, ...(["schedule", "checklist", "budget"] as const).filter((s) => s !== screen)];
  const onlyGreeting = messages.length === 1;

  return (
    <div ref={sheetRef} className="fixed inset-0 z-[70]" role="dialog" aria-modal="true" aria-label="AI 도우미">
      {/* 어두운 배경: 누르면 닫기 */}
      <div className="absolute inset-0 bg-ink/40" aria-hidden onClick={onClose} />

      <div className="absolute inset-x-0 bottom-0 mx-auto flex h-[85dvh] max-w-[480px] flex-col rounded-t-3xl bg-cloud shadow-2xl">
        {/* 제목 줄 */}
        <div className="flex items-center gap-2 border-b border-line px-5 pt-3 pb-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sky-deep text-white">
            <SparkleIcon size={18} />
          </span>
          <h2 className="text-lg font-bold">AI 도우미</h2>
          <span className="rounded-full bg-line px-2 py-0.5 text-xs font-semibold text-ink-muted">준비 중</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-mr-3 ml-auto flex h-11 w-11 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>

        {/* 대화 내용 */}
        <div ref={listRef} className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-5 py-4">
          {messages.map((m) =>
            m.role === "user" ? (
              <p key={m.id} className="max-w-[80%] self-end rounded-2xl rounded-br-md bg-sky-deep px-4 py-2.5 text-[15px] text-white">
                {m.text}
              </p>
            ) : (
              <div key={m.id} className="flex max-w-[88%] flex-col gap-2 self-start">
                <p className="rounded-2xl rounded-bl-md bg-white px-4 py-2.5 text-[15px] shadow-sm">{m.text}</p>
                {m.sample && <SamplePreview kind={m.sample} />}
              </div>
            ),
          )}

          {/* 처음에만: 예시 문장 버튼 */}
          {onlyGreeting && (
            <div className="mt-1 flex flex-col items-start gap-2">
              <p className="text-xs font-semibold text-ink-muted">이렇게 말해 보세요</p>
              {order.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(examples[s])}
                  className="min-h-11 rounded-full border border-sky-brand/40 bg-white px-4 text-left text-[15px] text-sky-deep active:bg-sky-soft"
                >
                  {examples[s]}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 입력 칸 */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(draft);
          }}
          className="flex items-end gap-2 border-t border-line bg-white px-4 pt-3 pb-[calc(12px+env(safe-area-inset-bottom))]"
        >
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="무엇을 추가할까요?"
            aria-label="AI에게 보낼 말"
            enterKeyHint="send"
            className="h-12 min-w-0 flex-1 rounded-full border border-line bg-cloud px-4 outline-none focus:border-sky-brand"
          />
          <button
            type="submit"
            disabled={draft.trim() === ""}
            aria-label="보내기"
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sky-deep text-white disabled:bg-line disabled:text-ink-muted"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" />
            </svg>
          </button>
        </form>
      </div>
    </div>
  );
}

// 연결되면 이렇게 보여요: [확인]/[취소] 미리보기 카드 (예시라서 누를 수 없어요)
function SamplePreview({ kind }: { kind: ChatScreen }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink-muted/40 bg-white/60 p-4 text-ink-muted">
      <div className="mb-2 flex items-center gap-2">
        <span className="rounded bg-line px-1.5 py-0.5 text-xs font-bold">예시</span>
        <span className="text-sm font-semibold">{screenName[kind]}에 추가</span>
      </div>
      {kind === "schedule" && (
        <ul className="text-[15px]">
          <li>Day 2 · 12:00 · 이치란 라멘 <span className="text-xs">(맛집)</span></li>
        </ul>
      )}
      {kind === "checklist" && (
        <ul className="text-[15px]">
          <li>☐ 보조배터리</li>
          <li>☐ 우산</li>
        </ul>
      )}
      {kind === "budget" && (
        <ul className="text-[15px]">
          <li>택시비 · 30,000원 · 결제: 나</li>
        </ul>
      )}
      <div className="mt-3 flex gap-2">
        <span aria-disabled className="flex h-11 flex-1 items-center justify-center rounded-xl bg-line text-sm font-bold">
          취소
        </span>
        <span aria-disabled className="flex h-11 flex-1 items-center justify-center rounded-xl bg-line text-sm font-bold">
          확인
        </span>
      </div>
    </div>
  );
}
