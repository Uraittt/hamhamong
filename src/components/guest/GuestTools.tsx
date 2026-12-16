"use client";

import { useState } from "react";
import InstallGuideSheet from "@/components/guest/InstallGuideSheet";
import { enterGuest, fetchGuestTrip } from "@/lib/guest";
import { isStandalone } from "@/lib/installApp";

const guideKey = (code: string) => `hamhamong:guest:guide:${code}`; // 안내를 한 번 봤는지
function guideSeen(code: string): boolean {
  try {
    return window.localStorage.getItem(guideKey(code)) !== null;
  } catch {
    return false;
  }
}

// 손님 일정 화면 맨 아래: [홈 화면에 추가하는 법] [공유받은 일정 다시 받기] (2026-12-16)
// 처음 열면 홈 화면 추가 안내 창을 한 번 띄워요 (이미 홈 화면 앱이면 안 띄워요)
export default function GuestTools({ code }: { code: string }) {
  // 이 칸은 화면이 뜬 뒤(브라우저 안)에서만 그려져서 바로 폰 상태를 읽어도 돼요
  const [standalone] = useState(isStandalone);
  const [guideOpen, setGuideOpen] = useState(() => !isStandalone() && !guideSeen(code));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  function closeGuide() {
    setGuideOpen(false);
    try {
      window.localStorage.setItem(guideKey(code), "1");
    } catch {
      // 무시
    }
  }

  async function handleRefetch() {
    if (!window.confirm("이 폰에서 고친 내용은 지워지고, 지금 공유된 일정으로 바뀌어요. 다시 받을까요?")) return;
    setBusy(true);
    setMessage("");
    try {
      const fresh = await fetchGuestTrip(code);
      if (!fresh) {
        setMessage("공유 링크가 꺼져 있어서 받을 수 없어요. 지금 일정은 그대로 두었어요.");
        return;
      }
      enterGuest(code, fresh);
      setMessage("공유된 일정을 다시 받았어요.");
      window.scrollTo({ top: 0 });
    } catch {
      setMessage("인터넷 연결을 확인한 뒤 다시 해 주세요.");
    } finally {
      setBusy(false);
    }
  }

  const linkClass =
    "flex min-h-11 items-center justify-center rounded-2xl px-3 text-sm font-semibold text-ink-muted active:bg-sky-soft disabled:opacity-40";

  return (
    <div className="flex flex-col items-center gap-1 px-5 pt-2 pb-10">
      {!standalone && (
        <button type="button" onClick={() => setGuideOpen(true)} className={linkClass}>
          📲 홈 화면에 추가하는 법
        </button>
      )}
      <button type="button" onClick={handleRefetch} disabled={busy} className={linkClass}>
        {busy ? "받는 중…" : "↻ 공유받은 일정 다시 받기"}
      </button>
      {message && (
        <p role="status" className="text-center text-sm text-ink-muted">
          {message}
        </p>
      )}
      {guideOpen && <InstallGuideSheet onClose={closeGuide} />}
    </div>
  );
}
