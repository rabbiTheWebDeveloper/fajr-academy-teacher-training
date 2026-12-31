"use client";

import { useEffect, useState } from "react";
import { taka } from "@/components/kit";

/**
 * Phones: the fee and the admission button stay in reach while reading. The bar waits until the
 * top screen (which has its own button) is gone and steps aside while the form is on screen.
 */
export default function MobileActionBar({ price, regularPrice = 0, closed = false }) {
  const [hidden, setHidden] = useState({ home: true, register: false });

  useEffect(() => {
    const io = new IntersectionObserver((entries) => setHidden((old) => ({ ...old, ...Object.fromEntries(entries.map((e) => [e.target.id, e.isIntersecting])) })));
    for (const id of ["home", "register"]) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  if (closed || hidden.home || hidden.register) return null;
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-4 border-t border-line bg-surface px-5 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pt-3 lg:hidden">
      <p className="leading-tight">
        <span className="block text-sm text-ink-2">একবারই ফি</span>
        <b className="text-xl font-bold">{taka(price)}</b>
        {regularPrice > price && <s className="ml-1.5 text-sm text-ink-3">{taka(regularPrice)}</s>}
      </p>
      <a href="#register" className="k-btn gold lg">
        ভর্তি হোন
      </a>
    </div>
  );
}
