"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { Tabs, bn } from "@/components/kit";

/** batches: [{ key, label, sessions: [{ key, title, text, topics, trainer, date, time, duration }] }] */
export default function CourseSessions({ batches }) {
  const [open, setOpen] = useState(batches[0].key);
  const batch = batches.find((b) => b.key === open);
  return (
    <div>
      <Tabs label="কোন ব্যাচের ক্লাস দেখবেন" items={batches.map((b) => ({ id: b.key, label: b.label }))} value={open} onChange={setOpen} />
      <ol>
        {batch.sessions.map((s, i) => (
          <li key={s.key} className="flex gap-4 border-b border-line py-5 sm:gap-6 sm:py-6">
            <span aria-hidden className="w-6 shrink-0 text-[1.75rem] font-bold leading-[1.1] text-sun-ink sm:w-8 sm:text-[2.125rem]">
              {bn(i + 1)}
            </span>
            <div className="min-w-0 flex-1">
              <h3 className="text-lg font-semibold leading-snug sm:text-[1.3125rem]">{s.title}</h3>
              {s.text && <p className="mt-1 text-ink-2 sm:text-base">{s.text}</p>}
              <p className="mt-1.5 text-sm">
                <span className="font-semibold">{s.date}</span>
                {s.time && <span className="text-ink-2">, {s.time}</span>}
              </p>
              {(s.topics.length > 0 || s.trainer) && (
                <details className="group mt-2">
                  <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
                    বিস্তারিত
                    <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <div className="mt-2 text-ink-2">
                    {s.topics.length > 0 && (
                      <ul className="list-disc space-y-0.5 pl-5 marker:text-ink-3">
                        {s.topics.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    )}
                    {s.trainer && <p className="mt-2">প্রশিক্ষক {s.trainer}</p>}
                  </div>
                </details>
              )}
            </div>
            {s.duration && <span className="hidden shrink-0 pt-1 text-sm text-ink-3 sm:block">{s.duration}</span>}
          </li>
        ))}
      </ol>
    </div>
  );
}
