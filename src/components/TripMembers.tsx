"use client";

import Link from "next/link";
import { useState } from "react";
import EmptyState from "@/components/EmptyState";
import GuestLinkCard from "@/components/GuestLinkCard";
import { useAuth } from "@/lib/auth";
import { formatDateRange } from "@/lib/date";
import { getTripMembers } from "@/lib/people";
import { getInviteLink, useAppData } from "@/lib/storage";

const cardClass = "rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgba(24,119,192,0.06)]";
const buttonClass =
  "flex h-12 w-full items-center justify-center rounded-2xl bg-sky-deep text-base font-semibold text-white active:opacity-80 disabled:opacity-40";

// 공유 창이 없거나 막힌 기기에서는 링크를 복사해요
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

// 함께하기 화면: 멤버 명단 + [초대 링크 보내기]
export default function TripMembers({ tripId }: { tripId: string }) {
  const data = useAppData();
  const { displayName } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [link, setLink] = useState(""); // 복사도 못 했을 때 보여줄 링크

  if (!data) return null;
  const trip = data.trips.find((t) => t.id === tripId);
  if (!trip) {
    return (
      <EmptyState icon="🔍" title="여행을 찾을 수 없어요" description="이미 삭제됐거나 여행에서 나갔을 수 있어요.">
        <Link href="/" className={buttonClass}>
          홈으로
        </Link>
      </EmptyState>
    );
  }
  const members = getTripMembers(data, trip.id);

  async function handleInvite() {
    setBusy(true);
    setMessage("");
    setLink("");
    try {
      const url = await getInviteLink(tripId);
      const text = `'${trip!.title}' 여행을 햄하몽에서 같이 짜요!`;
      if (typeof navigator.share === "function") {
        try {
          await navigator.share({ title: "햄하몽 여행 초대", text, url });
          setMessage("초대 링크를 보냈어요. 받은 사람이 링크를 열고 로그인하면 함께하게 돼요.");
          return;
        } catch (e) {
          // 공유 창을 그냥 닫은 경우는 조용히 끝
          if (e instanceof DOMException && e.name === "AbortError") return;
        }
      }
      if (await copyText(url)) {
        setMessage("초대 링크를 복사했어요. 카톡 등에 붙여넣어 보내 주세요.");
      } else {
        setLink(url);
        setMessage("아래 링크를 길게 눌러 복사해서 보내 주세요.");
      }
    } catch {
      setMessage(
        typeof navigator !== "undefined" && !navigator.onLine
          ? "인터넷 연결을 확인해 주세요."
          : "초대 링크를 만들지 못했어요. 잠시 뒤 다시 해 주세요.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <section className={cardClass}>
        <p className="text-sm font-semibold text-sky-deep">{trip.city}</p>
        <h2 className="mt-1 text-lg font-bold">{trip.title}</h2>
        <p className="mt-1 text-sm text-ink-muted">{formatDateRange(trip.startDate, trip.endDate)}</p>
      </section>

      <section aria-labelledby="members-title" className={cardClass}>
        <h2 id="members-title" className="text-sm font-semibold text-ink-muted">
          함께하는 사람 {members.length}명
        </h2>
        <ul className="mt-2 flex flex-col">
          {members.map((m) => {
            const isMe = m.userId === data.me;
            const name = isMe ? displayName : m.displayName || "이름 없음";
            return (
              <li key={m.userId} className="flex min-h-12 items-center gap-3 border-b border-line py-2 last:border-b-0">
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sky-deep text-sm font-bold text-white"
                >
                  {name.slice(0, 1)}
                </span>
                <span className="min-w-0 flex-1 truncate text-base font-semibold">
                  {name}
                  {isMe && <span className="font-normal text-ink-muted"> (나)</span>}
                </span>
                {m.role === "owner" && (
                  <span className="shrink-0 rounded-full bg-sky-soft px-2 py-0.5 text-xs font-bold text-sky-deep">
                    만든 사람
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <button type="button" onClick={handleInvite} disabled={busy} className={buttonClass}>
        {busy ? "링크 만드는 중…" : "초대 링크 보내기"}
      </button>
      {message && (
        <p role="status" className="text-center text-sm text-ink-muted">
          {message}
        </p>
      )}
      {link && (
        <p className="rounded-2xl bg-white p-3 text-center text-sm break-all select-all">{link}</p>
      )}
      <p className="text-center text-xs leading-relaxed text-ink-muted">
        링크는 7일 동안 쓸 수 있어요. 받은 사람이 링크를 열고 로그인하면 이 여행의 일정·준비물·가계부를 함께
        보고 고칠 수 있어요.
      </p>

      <GuestLinkCard tripId={trip.id} tripTitle={trip.title} />
    </div>
  );
}
