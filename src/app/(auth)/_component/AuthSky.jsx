"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import Horizon from "@/components/kit/Horizon";

const STOPS = [{ title: "" }, { title: "" }, { title: "" }, { title: "" }];
const TEXT = {
  "/login": ["প্রতিটি ক্লাসে একটু একটু করে ভোর হয়", "আপনার ক্লাস, শিট আর ফলাফল সব এক জায়গায়।"],
  "/forgot-password": ["অ্যাকাউন্টে ফিরতে এক মিনিট", "ইমেইলে পাওয়া লিংক দিয়ে নতুন পাসওয়ার্ড দিন।"],
  "/reset-password": ["আর এক ধাপ বাকি", "নতুন পাসওয়ার্ড রেখে আবার লগইন করুন।"],
};

/** Left half of the sign-in screens on desktop, a short band on top of the form on phones. */
export default function AuthSky() {
  const [title, text] = TEXT[usePathname()] || TEXT["/login"];
  return (
    <Horizon
      stops={STOPS}
      progress={2 / 3}
      showLabels={false}
      initialWidth={640}
      initialHeight={900}
      arc={(w, h) => (h < 400 ? { x0: 56, x1: w - 56, rise: h * 0.34, ground: 40, sun: 17, glow: 60 } : { x0: w * 0.14, x1: w * 0.87, rise: h * 0.33, ground: h * 0.17, sun: 34, glow: 130 })}
      className="!rounded-none max-lg:h-[250px] lg:sticky lg:top-0 lg:h-screen lg:w-[44.5%]"
    >
      <div className="relative z-[1] p-5 lg:p-12">
        <Link href="/" className="inline-flex items-center gap-3 text-lg font-bold lg:text-[1.3125rem]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/fajr-logo.png" alt="" className="size-10 rounded-[11px] object-cover lg:size-12" />
          ফজর একাডেমি
        </Link>
        <div className="mt-14 max-w-[480px] max-lg:hidden">
          <p className="text-[2.25rem] font-bold leading-[1.35]">{title}</p>
          <p className="mt-2.5 text-base">{text}</p>
        </div>
      </div>
    </Horizon>
  );
}
