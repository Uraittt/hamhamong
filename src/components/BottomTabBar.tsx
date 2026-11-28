"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type Tab = {
  href: string;
  label: string;
  icon: React.ReactNode;
};

// 아이콘은 그림 파일 없이 코드(SVG)로 직접 그림
const iconProps = {
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

const tabs: Tab[] = [
  {
    href: "/",
    label: "여행",
    icon: (
      // 비행기
      <svg {...iconProps}>
        <path d="M10.5 13.5 3 11l1.5-1.5 7.5 1 4-4.5c.8-.8 2.2-.8 3 0s.8 2.2 0 3l-4.5 4 1 7.5L14 22l-2.5-7.5-3 3V20l-1.5 1-1-3.5L2.5 16l1-1.5h2.5z" />
      </svg>
    ),
  },
  {
    href: "/schedule",
    label: "일정",
    icon: (
      // 달력
      <svg {...iconProps}>
        <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
        <path d="M3.5 10h17M8 3v4M16 3v4" />
      </svg>
    ),
  },
  {
    href: "/checklist",
    label: "준비물",
    icon: (
      // 체크 박스
      <svg {...iconProps}>
        <rect x="3.5" y="3.5" width="17" height="17" rx="3" />
        <path d="m8 12 3 3 5-6" />
      </svg>
    ),
  },
  {
    href: "/budget",
    label: "가계부",
    icon: (
      // 지갑
      <svg {...iconProps}>
        <path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3" />
        <rect x="3.5" y="7.5" width="17" height="12" rx="2.5" />
        <path d="M16 13.5h1.5" />
      </svg>
    ),
  },
];

export default function BottomTabBar() {
  const pathname = usePathname();

  // 지금 보고 있는 탭인지 확인 ("/"는 정확히 같을 때만, 나머지는 하위 주소 포함)
  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  return (
    <nav
      aria-label="메인 메뉴"
      className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[480px] border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="flex">
        {tabs.map((tab) => {
          const active = isActive(tab.href);
          return (
            <li key={tab.href} className="flex-1">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium transition-colors ${
                  active ? "text-sky-deep" : "text-ink-muted"
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    active ? "bg-sky-soft" : ""
                  }`}
                >
                  {tab.icon}
                </span>
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
