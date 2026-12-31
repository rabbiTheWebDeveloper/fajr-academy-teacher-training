"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Award, BookOpen, House, Receipt, Video } from "lucide-react";

/**
 * The trainee portal has exactly five places to be, so navigation is always visible: a row in the
 * header on desktop and a tab bar at the bottom on phones and tablets (no hidden drawer).
 */
const NAV_ITEMS = [
  { label: "হোম", short: "হোম", href: "/dashboard", icon: House },
  { label: "ক্লাস", short: "ক্লাস", href: "/classes", icon: Video },
  { label: "স্টাডি বুকস", short: "বই", href: "/materials", icon: BookOpen },
  { label: "ফলাফল ও সনদ", short: "ফলাফল", href: "/results", icon: Award },
  { label: "পেমেন্ট", short: "পেমেন্ট", href: "/payments", icon: Receipt },
];

const isActive = (pathname, href) => pathname === href || pathname.startsWith(`${href}/`);

export default function TOTNavClient() {
  const pathname = usePathname() || "";
  return (
    <nav aria-label="প্রধান মেনু" className="flex h-full items-stretch gap-1 max-lg:hidden">
      {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
        const active = isActive(pathname, href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2 whitespace-nowrap border-b-[3px] px-3.5 pt-[3px] ${
              active ? "border-brand font-semibold text-brand" : "border-transparent font-medium text-ink-2 hover:text-ink"
            }`}
          >
            <Icon aria-hidden className="size-[18px]" />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

/** Phones / tablets: fixed bottom tab bar. The layout reserves space for it. */
export function TOTBottomNav() {
  const pathname = usePathname() || "";
  return (
    <nav aria-label="প্রধান মেনু" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface pb-[env(safe-area-inset-bottom,0px)] lg:hidden print:hidden">
      <ul className="mx-auto grid max-w-xl grid-cols-5">
        {NAV_ITEMS.map(({ href, short, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={`flex h-16 flex-col items-center justify-center gap-1 text-[0.8125rem] active:bg-sunk ${active ? "font-semibold text-brand" : "font-medium text-ink-2"}`}
              >
                <Icon aria-hidden className="size-[22px]" />
                {short}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
