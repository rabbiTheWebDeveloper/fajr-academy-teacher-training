"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeftRight, ChevronDown, Globe, LogOut, UserRound } from "lucide-react";
import TOTNavClient from "./TOTNavClient";
import PushBell from "@/components/push/PushBell";
import { useLogout } from "@/components/TOTLogoutButton";
import { Avatar } from "@/components/kit";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

const ITEM = "cursor-pointer gap-3 rounded-lg py-2.5 text-[0.9375rem]";
const TITLES = /^(মো|মোঃ|মোছাঃ|মোসাঃ|ড|md|mst|dr|mr|mrs)[.:।]?$/i;

/** Brand, the five places of the portal, notifications and the account menu. */
export default function PortalHeader({ name, email, isTrainee, staffPanel }) {
  const router = useRouter();
  const { logout, loading, dialog } = useLogout();
  const words = name.trim().split(/\s+/).filter(Boolean);
  const firstName = words.find((w) => !TITLES.test(w)) || words[0] || "";

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-line bg-surface pt-[env(safe-area-inset-top,0px)] print:hidden">
        <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-5 lg:h-[72px]">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/fajr-logo.png" alt="" className="size-10 shrink-0 rounded-[9px] object-cover" />
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[1.0625rem] font-bold">ফজর একাডেমি</span>
              <span className="k-meta block truncate">টিচার ট্রেনিং</span>
            </span>
          </Link>

          <TOTNavClient />

          <div className="flex shrink-0 items-center gap-2">
            {isTrainee && <PushBell variant="tot" topics="নতুন নোটিশ, পেমেন্ট যাচাই ও মূল্যায়নের ফলাফল" />}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button type="button" aria-label="অ্যাকাউন্ট মেনু" className="flex h-11 cursor-pointer items-center gap-2 rounded-lg px-1 hover:bg-sunk">
                  <Avatar name={name} size={38} />
                  <span className="max-w-28 truncate font-semibold max-xl:hidden">{firstName}</span>
                  <ChevronDown aria-hidden className="size-4 text-ink-3 max-sm:hidden" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-60 rounded-xl p-1.5">
                <div className="px-2 pb-2 pt-1.5">
                  <div className="font-semibold">{name}</div>
                  <div className="k-meta truncate">{email}</div>
                </div>
                <DropdownMenuSeparator />
                {isTrainee && (
                  <DropdownMenuItem className={ITEM} onSelect={() => router.push("/dashboard?profile=1", { scroll: false })}>
                    <UserRound /> আমার প্রোফাইল
                  </DropdownMenuItem>
                )}
                {staffPanel && (
                  <DropdownMenuItem asChild className={ITEM}>
                    <Link href={staffPanel.href}>
                      <ArrowLeftRight /> {staffPanel.label}
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem asChild className={ITEM}>
                  <Link href="/">
                    <Globe /> ওয়েবসাইট
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" className={ITEM} disabled={loading} onSelect={logout}>
                  <LogOut /> {loading ? "লগআউট হচ্ছে…" : "লগআউট"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      {dialog}
    </>
  );
}
