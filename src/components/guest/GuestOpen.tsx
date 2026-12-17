"use client";

import { useEffect, useState } from "react";
import AuthMessage from "@/components/auth/AuthMessage";
import { enterGuest, fetchGuestTrip, forgetGuest, readGuestCopy, useGuestCode } from "@/lib/guest";

// 손님 링크(/guest/코드)를 열었을 때 (2026-12-16)
// 1) 이 폰에 저장해 둔 일정이 있으면 그걸로 (고친 내용 그대로)
// 2) 없으면 서버에서 공유된 일정을 받아 이 폰에 저장
// 그다음 children(일정 화면, 장소 추가·수정 화면)을 보여줘요. 주소는 /guest/코드… 그대로 (2026-12-17)
// (예전엔 /schedule로 옮겨 가서, 그 주소를 다른 브라우저로 열면 공유받은 일정이 아니라 앱의 일정 탭이 열렸어요)
export default function GuestOpen({ code, children }: { code: string; children: React.ReactNode }) {
  const active = useGuestCode();
  const [status, setStatus] = useState<"loading" | "gone" | "error">("loading");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (active === code) return; // 이미 이 링크로 보고 있으면 그대로
    let cancelled = false;
    const saved = readGuestCopy(code);
    if (saved) {
      enterGuest(code, saved);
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
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [code, retry, active]);

  if (active === code) return <>{children}</>;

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
