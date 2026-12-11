"use client";

import Link from "next/link";

export type CardMenuItem = {
  label: string;
  href?: string; // 누르면 이동할 주소
  onSelect?: () => void; // 누르면 실행할 동작
  danger?: boolean; // 삭제처럼 빨간 글씨
  disabled?: boolean;
};

type CardMenuProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string; // 화면 읽기 프로그램용 이름 (예: "오사카 여행 설정")
  items: CardMenuItem[];
  shifted?: boolean; // 오른쪽 끝에 다른 버튼(끌기 손잡이)이 있으면 한 칸 왼쪽으로
};

// 카드 오른쪽 위 점 3개 버튼 + 아래로 펼쳐지는 메뉴
// (카드를 감싸는 요소에 className="relative"가 있어야 위치가 맞아요)
export default function CardMenu({ open, onOpenChange, label, items, shifted = false }: CardMenuProps) {
  const right = shifted ? "right-11" : "right-2";
  const close = () => onOpenChange(false);

  return (
    <>
      <button
        type="button"
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => onOpenChange(!open)}
        className={`absolute top-2 ${right} flex h-11 w-11 items-center justify-center rounded-full text-ink-muted active:bg-sky-soft`}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
          <circle cx="12" cy="5" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="12" cy="19" r="2" />
        </svg>
      </button>

      {open && (
        <>
          {/* 메뉴 바깥을 누르면 닫히도록 화면 전체를 덮는 투명 막 */}
          <div className="fixed inset-0 z-40" aria-hidden onClick={close} />
          <ul
            role="menu"
            className={`absolute top-12 ${right} z-50 w-max min-w-36 overflow-hidden rounded-2xl border border-line bg-white py-1 shadow-lg`}
          >
            {items.map((item) => {
              const color = item.danger
                ? "text-red-500 active:bg-red-50"
                : "text-ink active:bg-sky-soft";
              const className = `flex h-11 w-full items-center px-4 text-base disabled:text-ink-muted/40 ${color}`;
              return (
                <li key={item.label} role="none">
                  {item.href && !item.disabled ? (
                    // 이동 전에 메뉴를 닫아야 돌아왔을 때 열린 채로 남지 않아요
                    <Link role="menuitem" href={item.href} onClick={close} className={className}>
                      {item.label}
                    </Link>
                  ) : (
                    <button
                      type="button"
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={() => {
                        close();
                        item.onSelect?.();
                      }}
                      className={className}
                    >
                      {item.label}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </>
  );
}
