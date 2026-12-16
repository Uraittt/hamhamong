"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AuthMessage from "@/components/auth/AuthMessage";
import { enterGuest, fetchGuestTrip, forgetGuest, readGuestCopy } from "@/lib/guest";

// 손님 링크(/guest/코드)를 열었을 때 (2026-12-16)
// 1) 이 폰에 저장해 둔 일정이 있으면 그걸로 (고친 내용 그대로)
// 2) 없으면 서버에서 공유된 일정을 받아 이 폰에 저장
// 그다음 일정 화면으로 가요
export default function GuestOpen({ code }: { code: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<"loading" | "gone" | "error">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const saved = readGuestCopy(code);
    if (saved) {
      enterGuest(code, saved);
      router.replace("/schedule");
      return;
    }
    fetchGuestTrip(code)
      .then((data) => {
        if (cancelled) return;
        if (!data) {
          forgetGuest(code);
          setStatus("gone");
          return;
        }
        enterGuest(code, data);
        router.replace("/schedule");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [code, retry, router]);

  if (status === "gone") {
    return (
      <AuthMessage
        title="열 수 없는 링크예요"
        description="공유한 사람이 링크를 껐거나, 주소가 잘못됐을 수 있어요. 공유한 사람에게 새 링크를 받아 주세요."
      />
    );
  }
  if (status === "error") {
    return (
      <AuthMessage
        title="일정을 받지 못했어요"
        description="인터넷 연결을 확인한 뒤 다시 시도해 주세요."
        actionLabel="다시 시도"
        onAction={() => {
          setStatus("loading");
          setRetry((n) => n + 1);
        }}
      />
    );
  }
  return <AuthMessage title="일정을 불러오는 중…" />;
}
