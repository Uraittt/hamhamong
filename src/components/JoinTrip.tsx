"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatDateRange } from "@/lib/date";
import { fetchInviteInfo, joinTrip, setCurrentTrip, type InviteInfo } from "@/lib/storage";

const buttonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80 disabled:opacity-40";
const subButtonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl border border-line bg-white text-base font-semibold text-ink active:bg-sky-soft";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "notFound" }
  | { kind: "ready"; info: InviteInfo };

// 초대 링크(/join/코드)를 열었을 때: "○○ 님의 ○○ 여행에 함께할까요?"
export default function JoinTrip({ code }: { code: string }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [retry, setRetry] = useState(0);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState("");

  useEffect(() => {
    let cancelled = false;
    fetchInviteInfo(code).then(
      (info) => {
        if (!cancelled) setState(info ? { kind: "ready", info } : { kind: "notFound" });
      },
      () => {
        if (!cancelled) setState({ kind: "error" });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [code, retry]);

  async function handleJoin() {
    setJoining(true);
    setJoinError("");
    try {
      await joinTrip(code);
      router.push("/schedule");
    } catch {
      setJoinError(
        !navigator.onLine ? "인터넷 연결을 확인해 주세요." : "들어가지 못했어요. 링크가 만료됐을 수 있어요.",
      );
      setJoining(false);
    }
  }

  let body: React.ReactNode;
  if (state.kind === "loading") {
    body = <h1 className="text-lg font-bold">초대 정보를 불러오는 중…</h1>;
  } else if (state.kind === "error") {
    body = (
      <>
        <h1 className="text-lg font-bold">초대 정보를 불러오지 못했어요</h1>
        <p className="mt-2 text-[15px] text-ink-muted">인터넷 연결을 확인한 뒤 다시 시도해 주세요.</p>
        <button
          type="button"
          onClick={() => {
            setState({ kind: "loading" });
            setRetry((n) => n + 1);
          }}
          className={`${buttonClass} mt-6`}
        >
          다시 시도
        </button>
      </>
    );
  } else if (state.kind === "notFound") {
    body = (
      <>
        <div aria-hidden className="text-4xl">🔍</div>
        <h1 className="mt-3 text-lg font-bold">없는 초대 링크예요</h1>
        <p className="mt-2 text-[15px] text-ink-muted">링크 주소가 잘렸거나 여행이 삭제됐을 수 있어요. 새 링크를 받아 주세요.</p>
        <button type="button" onClick={() => router.push("/")} className={`${subButtonClass} mt-6`}>
          홈으로
        </button>
      </>
    );
  } else {
    const { info } = state;
    const tripCard = (
      <div className="mt-5 w-full rounded-3xl bg-white p-5 text-left shadow-[0_2px_12px_rgba(24,119,192,0.06)]">
        <p className="text-sm font-semibold text-sky-deep">{info.city}</p>
        <p className="mt-1 text-lg font-bold">{info.title}</p>
        <p className="mt-1 text-sm text-ink-muted">
          {formatDateRange(info.startDate, info.endDate)} · 지금 {info.memberCount}명
        </p>
      </div>
    );
    if (info.alreadyMember) {
      body = (
        <>
          <div aria-hidden className="text-4xl">👋</div>
          <h1 className="mt-3 text-lg font-bold">이미 함께하고 있는 여행이에요</h1>
          {tripCard}
          <button
            type="button"
            onClick={() => {
              setCurrentTrip(info.tripId);
              router.push("/schedule");
            }}
            className={`${buttonClass} mt-6`}
          >
            일정 보러 가기
          </button>
        </>
      );
    } else if (info.expired) {
      body = (
        <>
          <div aria-hidden className="text-4xl">⏰</div>
          <h1 className="mt-3 text-lg font-bold">초대 링크가 만료됐어요</h1>
          <p className="mt-2 text-[15px] text-ink-muted">
            링크는 7일 동안만 쓸 수 있어요. {info.inviterName ? `${info.inviterName} 님께` : "초대한 사람에게"} 새 링크를 부탁해 주세요.
          </p>
          {tripCard}
          <button type="button" onClick={() => router.push("/")} className={`${subButtonClass} mt-6`}>
            홈으로
          </button>
        </>
      );
    } else {
      body = (
        <>
          <div aria-hidden className="text-4xl">✈️</div>
          <h1 className="mt-3 text-lg font-bold">
            {info.inviterName ? `${info.inviterName} 님이 여행에 초대했어요` : "여행에 초대받았어요"}
          </h1>
          <p className="mt-2 text-[15px] text-ink-muted">함께하면 일정·준비물·가계부를 같이 보고 고칠 수 있어요.</p>
          {tripCard}
          <button type="button" onClick={handleJoin} disabled={joining} className={`${buttonClass} mt-6`}>
            {joining ? "들어가는 중…" : "함께하기"}
          </button>
          {joinError && (
            <p role="alert" className="mt-3 text-sm font-medium text-red-500">
              {joinError}
            </p>
          )}
          <button type="button" onClick={() => router.push("/")} className="mt-2 h-11 text-sm text-ink-muted">
            나중에 할게요
          </button>
        </>
      );
    }
  }

  return (
    <main className="flex min-h-[calc(100dvh-64px-env(safe-area-inset-bottom))] flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] text-center">
      <p className="mb-6 text-2xl font-bold text-sky-deep">햄하몽</p>
      <div className="flex w-full max-w-sm flex-col items-center">{body}</div>
    </main>
  );
}
