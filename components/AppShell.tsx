"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAppState } from "@/lib/store";

const TABS: { href: string; label: string; icon: ReactNode }[] = [
  {
    href: "/",
    label: "Today",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
      </>
    ),
  },
  {
    href: "/missed",
    label: "Missed",
    icon: (
      <>
        <path d="M12 7.5V12l3 2" />
        <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1" />
        <path d="M3.5 4.5v3.2h3.2" />
      </>
    ),
  },
  {
    href: "/days",
    label: "Days",
    icon: (
      <>
        <rect x="3.5" y="5" width="17" height="15.5" rx="3.5" />
        <path d="M3.5 10h17M8 3v3.5M16 3v3.5" />
      </>
    ),
  },
  {
    href: "/settings",
    label: "Settings",
    icon: (
      <>
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
        <circle cx="15" cy="7" r="2.2" />
        <circle cx="9" cy="17" r="2.2" />
      </>
    ),
  },
];

/**
 * The frame around every screen: the page area and the bar at the bottom.
 * It holds nothing personal, so the server can draw it ahead of time.
 */
export default function AppShell({ children }: { children: ReactNode }) {
  const s = useAppState();
  // A static site adds a slash to the end of every address ("/missed/").
  // Drop it, so the tab for the current screen is still found.
  const pathname = usePathname().replace(/(.)\/$/, "$1");

  return (
    <div className="mx-auto min-h-dvh max-w-[480px] pb-[calc(112px+env(safe-area-inset-bottom))]">
      <main key={pathname} className="rise">
        {children}
      </main>
      {s.ready && (
        // A round pill that floats above the page instead of a bar stuck to the edge.
        // The outer box ignores taps, so only the pill itself can be pressed.
        // Its shape and the even gap around the buttons live in globals.css (.tabbar).
        <nav
          aria-label="Main"
          className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center bg-gradient-to-t from-bg via-bg/70 to-transparent px-4 pt-10 pb-[calc(14px+env(safe-area-inset-bottom))]"
        >
          <div className="tabbar pointer-events-auto">
            {TABS.map((tab) => {
              const on = pathname === tab.href;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  aria-current={on ? "page" : undefined}
                  className={`flex w-[70px] shrink-0 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition-colors ${
                    on ? "bg-ink text-bg" : "text-muted"
                  }`}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {tab.icon}
                  </svg>
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}
