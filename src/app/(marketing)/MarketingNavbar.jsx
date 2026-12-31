"use client";

import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Btn } from "@/components/kit";
import { FACEBOOK_MESSENGER_URL } from "./contact";

const LINKS = [
  ["#courses", "ব্যাচ"],
  ["#curriculum", "কারিকুলাম"],
  ["#instructors", "প্রশিক্ষক"],
  ["#eligibility", "যোগ্যতা"],
  ["#faq", "প্রশ্নোত্তর"],
];

export function Brand({ href = "#home" }) {
  return (
    <a href={href} className="flex min-w-0 items-center gap-3 text-lg font-bold sm:text-xl">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/fajr-logo.png" alt="" className="size-10 shrink-0 rounded-[10px] object-cover sm:size-11" />
      <span className="truncate">ফজর একাডেমি</span>
    </a>
  );
}

/** `account` ({ href }) is set when the visitor is already signed in: the login button then opens their panel. */
export default function MarketingNavbar({ account = null }) {
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const portal = account?.href ? [account.href, "আমার প্যানেল"] : ["/login", "লগইন"];

  useEffect(() => {
    const onScroll = () => setSolid(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    const before = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = before;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <header className={`fixed inset-x-0 top-0 z-40 text-white transition-colors duration-200 ${solid || open ? "bg-[#0b1330]" : ""}`}>
      <div className="mx-auto flex h-[68px] max-w-[1200px] items-center justify-between gap-4 px-5 lg:h-[84px]">
        <Brand />
        <nav aria-label="প্রধান মেনু" className="hidden items-center gap-7 font-medium lg:flex">
          {LINKS.map(([href, label]) => (
            <a key={href} href={href} className="py-2 underline-offset-8 hover:underline">
              {label}
            </a>
          ))}
        </nav>
        <div className="hidden items-center gap-2.5 lg:flex">
          <Btn v="sky" href={portal[0]}>
            {portal[1]}
          </Btn>
          <a href="#register" className="k-btn gold">
            ভর্তি হোন
          </a>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "মেনু বন্ধ করুন" : "মেনু খুলুন"}
          className="-mr-2 flex size-11 cursor-pointer items-center justify-center rounded-lg lg:hidden"
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {open && (
        <div id="site-menu" className="h-[calc(100dvh-68px)] overflow-y-auto px-5 pb-8 lg:hidden">
          <nav aria-label="প্রধান মেনু">
            {LINKS.map(([href, label]) => (
              <a key={href} href={href} onClick={() => setOpen(false)} className="flex h-14 items-center border-b border-white/15 text-lg font-semibold">
                {label}
              </a>
            ))}
            <a href={FACEBOOK_MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="flex h-14 items-center text-lg font-semibold">
              মেসেঞ্জারে কথা বলুন
            </a>
          </nav>
          <div className="mt-5 grid gap-3">
            <a href="#register" onClick={() => setOpen(false)} className="k-btn gold lg">
              ভর্তি হোন
            </a>
            <Btn v="sky" size="lg" href={portal[0]}>
              {portal[1]}
            </Btn>
          </div>
        </div>
      )}
    </header>
  );
}
