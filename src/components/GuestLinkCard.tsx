"use client";

import { useEffect, useState } from "react";
import { createGuestLink, deleteGuestLink, fetchGuestLink, guestUrl, type GuestLinkState } from "@/lib/guest";
import { canEdit } from "@/lib/storage";

// 함께하기 화면의 "손님에게 공유" 칸 (2026-12-16 HM 님)
// 손님 = 함께 여행하지 않고 일정만 받는 사람. 로그인 없이 링크로 일정을 받아 자기 폰에서 고쳐요.
// 스위치 켜기 = 링크 만들기, 끄기 = 링크 지우기(다시 켜면 새 주소)
export default function GuestLinkCard({ tripId, tripTitle }: { tripId: string; tripTitle: string }) {
  const [link, setLink] = useState<GuestLinkState | null>(null); // null = 불러오는 중
  const [loadFailed, setLoadFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [shownUrl, setShownUrl] = useState(""); // 복사도 못 했을 때 보여줄 링크

  useEffect(() => {
    let cancelled = false;
    fetchGuestLink(tripId)
      .then((state) => {
        if (!cancelled) setLink(state);
      })
      .catch(() => {
        if (!cancelled) setLoadFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  const on = !!link?.code;

  async function handleToggle() {
    if (!link || busy || !canEdit()) return;
    setMessage("");
    setShownUrl("");
    if (on) {
      const ok = window.confirm(
        "손님 링크를 끌까요? 새로 여는 사람은 일정을 받을 수 없어요. (이미 받은 손님 폰의 일정은 그대로 남아요)",
      );
      if (!ok) return;
    }
    setBusy(true);
    try {
      if (on) {
        await deleteGuestLink(tripId);
        setLink({ ready: true, code: null });
        setMessage("손님 링크를 껐어요.");
      } else {
        const code = await createGuestLink(tripId);
        setLink({ ready: true, code });
        setMessage("손님 링크를 켰어요. [링크 보내기]로 보내 주세요.");
      }
    } catch {
      setMessage("바꾸지 못했어요. 잠시 뒤 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSend() {
    if (!link?.code) return;
    setMessage("");
    setShownUrl("");
    const url = guestUrl(link.code);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title: tripTitle, text: `'${tripTitle}' 일정이에요. 가입 없이 열 수 있어요.`, url });
        return;
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage("링크를 복사했어요. 카톡 등에 붙여넣어 보내 주세요.");
    } catch {
      setShownUrl(url);
      setMessage("아래 링크를 길게 눌러 복사해서 보내 주세요.");
    }
  }

  return (
    <section
      aria-labelledby="guest-title"
      className="rounded-3xl bg-white p-5 shadow-[0_2px_12px_rgba(24,119,192,0.06)]"
    >
      <h2 id="guest-title" className="text-sm font-semibold text-ink-muted">
        손님에게 공유
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
        함께 가지 않는 사람에게 일정을 보내요. 손님은 가입 없이 일정을 받아 자기 폰에서 마음대로 고쳐요. 손님이
        고친 내용은 우리 일정에 들어오지 않아요.
      </p>

      {loadFailed ? (
        <p className="mt-3 text-sm text-ink-muted">손님 링크 정보를 불러오지 못했어요. 인터넷 연결을 확인해 주세요.</p>
      ) : link && !link.ready ? (
        <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-sm leading-relaxed text-amber-800">
          아직 준비 중이에요. Supabase에서 12_손님공유.sql을 실행하면 쓸 수 있어요.
        </p>
      ) : (
        <div className="mt-2 flex items-center gap-3 border-b border-line py-3">
          <span aria-hidden className="w-8 text-center text-2xl">
            🎁
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold">손님 링크</p>
            <p className="mt-0.5 text-[13px] leading-snug text-ink-muted">
              일정·지도만 보내요. 준비물·가계부·계좌는 안 가요
            </p>
            {on && (
              <button
                type="button"
                onClick={handleSend}
                className="mt-2 h-11 rounded-xl bg-sky-deep px-4 text-sm font-semibold text-white active:opacity-80"
              >
                링크 보내기
              </button>
            )}
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="손님 링크 켜기"
            onClick={handleToggle}
            disabled={!link || busy}
            className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors disabled:opacity-50 ${
              on ? "bg-sky-deep" : "bg-[#d5dde5]"
            }`}
          >
            <span
              aria-hidden
              className={`absolute top-0.5 h-[27px] w-[27px] rounded-full bg-white shadow transition-all ${
                on ? "right-0.5" : "left-0.5"
              }`}
            />
          </button>
        </div>
      )}
      {message && (
        <p role="status" className="mt-3 text-sm text-ink-muted">
          {message}
        </p>
      )}
      {shownUrl && <p className="mt-2 rounded-2xl bg-cloud p-3 text-sm break-all select-all">{shownUrl}</p>}
      {(link?.ready ?? true) && !loadFailed && (
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          스위치를 끄면 새로 여는 사람은 못 받아요. 이미 받은 손님 폰의 일정은 그대로 남아요. 다시 켜면 새 주소가
          만들어져요.
        </p>
      )}
    </section>
  );
}
