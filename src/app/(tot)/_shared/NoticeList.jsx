"use client";

import { useState } from "react";
import { Pin } from "lucide-react";
import { Btn, Chip } from "@/components/kit";
import { formatDate } from "./format";

const PRIORITY = { urgent: ["জরুরি", "r"], important: ["গুরুত্বপূর্ণ", "a"] };

/** Instructor notices for the trainee's own batch (already filtered on the server, pinned first). */
export default function NoticeList({ notices = [], limit = 3, className = "" }) {
  const [all, setAll] = useState(false);
  if (notices.length === 0) return null;
  const list = all ? notices : notices.slice(0, limit);

  return (
    <section className={`k-card k-pad ${className}`}>
      <h2 className="k-h2 mb-1">নোটিশ</h2>
      <ul className="divide-y divide-line-2">
        {list.map((n) => {
          const priority = PRIORITY[n.priority];
          return (
            <li key={n._id} className="flex gap-3 py-3.5 last:pb-0">
              {n.isPinned && <Pin aria-label="পিন করা" className="mt-1 size-[17px] shrink-0 text-sun-ink" />}
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold leading-snug">{n.title}</span>
                  {priority && <Chip tone={priority[1]}>{priority[0]}</Chip>}
                </div>
                <p className="mt-0.5 whitespace-pre-line text-sm leading-relaxed text-ink-2 wrap-anywhere">{n.content}</p>
                <p className="k-meta mt-1">{[n.instructorName, formatDate(n.createdAt)].filter(Boolean).join(", ")}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {notices.length > limit && (
        <Btn v="q" size="sm" className="-ml-2.5 mt-2" onClick={() => setAll((v) => !v)}>
          {all ? "কম দেখুন" : "সব নোটিশ দেখুন"}
        </Btn>
      )}
    </section>
  );
}
