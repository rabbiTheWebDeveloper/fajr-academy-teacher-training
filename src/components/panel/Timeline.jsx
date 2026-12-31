"use client";

import { useState } from "react";
import { Btn, bn } from "@/components/kit";
import { relDay, weekday, monthYear } from "@/lib/horizon";

/** Class days down a line: gold = held, blue = today / next, hollow = ahead. */
export function Timeline({ children }) {
  return <ol className="relative">{children}</ol>;
}

/** Month heading between two days of different months. */
export function TimelineMonth({ at }) {
  return (
    <li className="pb-2 pt-1 sm:pl-[7.25rem]">
      <h2 className="text-sm font-semibold text-ink-2">{at ? monthYear(at) : "তারিখ ঠিক হয়নি"}</h2>
    </li>
  );
}

export function TimelineRow({ at, now, held, current, children }) {
  const near = at ? relDay(at, now) : "";
  const label = !at ? "" : ["আজ", "আগামীকাল", "গতকাল"].includes(near) ? near : weekday(at);
  return (
    <li className="relative pb-3 sm:grid sm:grid-cols-[4.5rem_1.25rem_minmax(0,1fr)] sm:gap-x-3">
      <div className="mb-1.5 flex items-baseline gap-2 sm:mb-0 sm:block sm:pt-3 sm:text-right">
        <div className={`text-[1.375rem] font-bold leading-tight ${current ? "text-brand" : ""}`}>{at ? dayOf(at) : "–"}</div>
        <div className="k-meta">{label}</div>
      </div>
      <div className="relative hidden sm:block" aria-hidden>
        <span className="absolute -bottom-3 left-1/2 top-0 w-px -translate-x-1/2 bg-line" />
        <span
          className={`absolute left-1/2 top-[1.375rem] size-3 -translate-x-1/2 rounded-full border-2 ${
            current ? "border-brand bg-brand" : held ? "border-sun bg-sun" : "border-ink-3 bg-page"
          }`}
        />
      </div>
      <div className={`k-card p-4 sm:px-5 ${current ? "!border-brand ring-1 ring-brand" : ""}`}>{children}</div>
    </li>
  );
}

const dayOf = (at) => bn(String(new Date(at + 6 * 3600000).getUTCDate()).padStart(2, "0"));

/** One link, pasted and saved in place. onSave(url) resolves to true when it was stored. */
export function LinkForm({ label, placeholder, hint, icon: Icon, onSave, onCancel, initial = "" }) {
  const [url, setUrl] = useState(initial);
  const [saving, setSaving] = useState(false);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setSaving(true);
        await onSave(url.trim());
        setSaving(false);
      }}
    >
      <div className="flex flex-wrap gap-2.5">
        <span className="relative min-w-0 flex-[1_1_14rem]">
          {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-ink-3" />}
          <input type="url" required aria-label={label} placeholder={placeholder || label} value={url} onChange={(e) => setUrl(e.target.value)} className={`k-inp ${Icon ? "!pl-10" : ""}`} />
        </span>
        {onCancel && <Btn onClick={onCancel}>বাতিল</Btn>}
        <Btn v="p" type="submit" disabled={saving || !url.trim()}>
          {saving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
        </Btn>
      </div>
      {hint && <p className="k-hint mt-1.5">{hint}</p>}
    </form>
  );
}
