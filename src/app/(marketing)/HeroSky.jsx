"use client";

import Horizon from "@/components/kit/Horizon";

const HOME = [
  { title: "ওরিয়েন্টেশন", sub: "শিশুর মন বোঝা" },
  { title: "সেশন ০২", sub: "তাজবীদ ও মাখরাজ" },
  { title: "সেশন ০৩", sub: "ডিজিটাল ক্লাসরুম" },
  { title: "সনদ", sub: "ডেমো ও মূল্যায়ন" },
];
const CAMPAIGN = [
  { title: "ভর্তি", sub: "আজই" },
  { title: "৪টি ক্লাস", sub: "এক মাসে" },
  { title: "ডেমো", sub: "ফাইনাল সেশন" },
  { title: "সনদ", sub: "ও কাজের সুযোগ" },
];

// Phones: the course runs up the empty lower half of the screen, without labels.
const phone = (w, ground) => ({ x0: 40, x1: w - 76, rise: 200, ground, sun: 25, glow: 92 });

/** The sky behind the top of the home page: the whole course, from orientation to the certificate. */
export function HomeSky({ children }) {
  return (
    <Horizon
      stops={HOME}
      progress={1}
      initialWidth={1440}
      initialHeight={760}
      arc={(w, h, narrow) => (narrow ? phone(w, 188) : { x0: w * 0.17, x1: Math.min(w * 0.83, w - 130), rise: h * 0.43, ground: 92, sun: 40, glow: 150 })}
      className="!rounded-none max-sm:min-h-[clamp(680px,100svh,860px)] sm:min-h-[760px] max-sm:[&_.k-stop]:hidden"
    >
      {children}
    </Horizon>
  );
}

/** The sky of the campaign page: the sun is still on the ground, the course starts with this form. */
export function CampaignSky({ children }) {
  return (
    <Horizon
      stops={CAMPAIGN}
      progress={0}
      initialWidth={1440}
      initialHeight={900}
      arc={(w, h) => {
        const left = Math.max(0, (w - 1200) / 2);
        return { x0: left + 60, x1: left + Math.min(w * 0.5, 600), rise: 210, ground: 120, sun: 30, glow: 110 };
      }}
      className="flex min-h-svh flex-col !rounded-none max-lg:[&_.k-arc]:opacity-0 max-lg:[&_.k-stop]:hidden"
    >
      {children}
    </Horizon>
  );
}
