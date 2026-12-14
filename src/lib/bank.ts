// 정산 계좌: 은행 목록, 입력 검사, [복사] 문구
import type { BankAccount } from "@/types/trip";

/** 고르기 쉬운 은행 목록 (없는 곳은 "기타"를 골라 직접 적어요) */
export const BANKS = [
  "카카오뱅크",
  "토스뱅크",
  "케이뱅크",
  "KB국민은행",
  "신한은행",
  "우리은행",
  "하나은행",
  "NH농협은행",
  "지역농·축협",
  "IBK기업은행",
  "SC제일은행",
  "한국씨티은행",
  "iM뱅크(대구)",
  "부산은행",
  "경남은행",
  "광주은행",
  "전북은행",
  "제주은행",
  "KDB산업은행",
  "수협은행",
  "새마을금고",
  "신협",
  "우체국",
] as const;

export const OTHER_BANK = "기타";

/** 계좌번호 입력 정리: 숫자와 - 만 남기고, -가 겹치거나 앞뒤에 있으면 정리 */
export function cleanAccountNumber(raw: string): string {
  return raw
    .replace(/[\s.]/g, "-")
    .replace(/[^0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

/** 입력이 이상하면 안내 문구, 괜찮으면 "" (DB 규칙: 숫자와 -, 6~30자) */
export function accountProblem(bank: string, number: string, holder: string): string {
  if (bank.trim() === "") return "은행을 골라 주세요.";
  if (bank.trim().length > 30) return "은행 이름은 30자까지 적을 수 있어요.";
  const digits = number.replace(/-/g, "");
  if (digits.length === 0) return "계좌번호를 적어 주세요.";
  if (digits.length < 6 || number.length > 30) return "계좌번호 길이를 다시 확인해 주세요.";
  if (holder.trim() === "") return "예금주를 적어 주세요.";
  if (holder.trim().length > 30) return "예금주는 30자까지 적을 수 있어요.";
  return "";
}

/** 화면에 보일 계좌 한 줄: 카카오뱅크 3333-01-1234567 (홍길동) */
export function accountLine(a: Pick<BankAccount, "bank" | "number" | "holder">): string {
  return `${a.bank} ${a.number} (${a.holder})`;
}

/** [복사] 버튼이 복사하는 문구: 계좌 + 보낼 금액 */
export function transferCopyText(a: Pick<BankAccount, "bank" | "number" | "holder">, amountKrw: number): string {
  return `${accountLine(a)} ${Math.round(amountKrw).toLocaleString("ko-KR")}원`;
}

/** 글자 복사. 새 방식(clipboard)이 막힌 브라우저는 예전 방식으로 한 번 더 */
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * 토스 송금 화면을 은행·계좌·금액이 채워진 채로 여는 주소.
 * 공식 문서는 없고, 토스 앱의 "계좌로 받기" QR 안에 들어 있는 주소 형식을 그대로 써요.
 * 계좌번호는 숫자만 넣어요.
 */
export function tossSendUrl(a: Pick<BankAccount, "bank" | "number">, amountKrw: number): string {
  const amount = Math.round(amountKrw);
  const accountNo = a.number.replace(/[^0-9]/g, "");
  return `supertoss://send?amount=${amount}&bank=${encodeURIComponent(a.bank)}&accountNo=${accountNo}`;
}

/**
 * 카카오페이 여는 주소. 카카오페이는 금액을 채워서 여는 공개된 방법이 없어서
 * 계좌·금액을 먼저 복사하고 앱만 열어요.
 * kakaotalk:// 는 결제사 문서에 나오는 카카오페이용 주소이고, 뒤의 /kakaopay/home 은 확인 안 된 경로예요.
 * 폰에서 안 열리면 이 한 줄만 고치면 돼요.
 */
export const KAKAOPAY_OPEN_URL = "kakaotalk://kakaopay/home";

/** 다른 앱 열기 (주소를 바꾸면 폰이 그 앱을 열어 줘요) */
export function openApp(url: string) {
  window.location.href = url;
}
