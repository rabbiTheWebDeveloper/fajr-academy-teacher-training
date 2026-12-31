"use client";

import { Check, Minus, Plus } from "lucide-react";
import { Chip, bn } from "@/components/kit";
import { GRADES, RESULT_CHIP } from "@/components/kit/Scores";
import { SCORE_CRITERIA, clampScore, gradeFor, totalOf } from "./utils";

/** The four criteria, 25 marks each: − / + for one mark, the slider for a big move. */
export function ScoreInputs({ scores, onChange, compact }) {
  const set = (key, value) => onChange((old) => ({ ...old, [key]: clampScore(value) }));
  return (
    <div className="divide-y divide-line-2">
      {SCORE_CRITERIA.map((c) => {
        const n = scores[c.key];
        return (
          <div key={c.key} className={compact ? "py-3.5" : "py-[1.125rem]"}>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="k-h3">{c.name}</div>
                <div className={`k-sub ${compact ? "max-sm:hidden" : ""}`}>{c.desc}</div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button type="button" className="k-btn ic sm" disabled={n <= 0} onClick={() => set(c.key, n - 1)} aria-label={`${c.name}: এক নম্বর কমান`}>
                  <Minus />
                </button>
                <span className="w-[4.25rem] whitespace-nowrap text-center">
                  <b className="text-2xl font-bold leading-none">{bn(n)}</b> <span className="k-meta">/২৫</span>
                </span>
                <button type="button" className="k-btn ic sm" disabled={n >= 25} onClick={() => set(c.key, n + 1)} aria-label={`${c.name}: এক নম্বর বাড়ান`}>
                  <Plus />
                </button>
              </div>
            </div>
            <input type="range" min="0" max="25" value={n} onChange={(e) => set(c.key, e.target.value)} aria-label={c.name} aria-valuetext={`${bn(n)}, ২৫-এর মধ্যে`} className="k-range mt-2.5" style={{ "--v": `${n * 4}%` }} />
          </div>
        );
      })}
    </div>
  );
}

// [width of the band out of 100, first mark of the band]
const BANDS = [
  [40, 0, "var(--bad)"],
  [10, 40, "var(--bad)"],
  [15, 50, "var(--sun)"],
  [10, 65, "var(--brand)"],
  [10, 75, "var(--brand)"],
  [15, 85, "var(--good)"],
];
const NEXT = [
  [50, "পর্যালোচনায় যাবেন"],
  [65, "সনদ পাবেন"],
  [85, "নিয়োগের যোগ্য হবেন"],
];

/** Total, grade and result worked out while marking, and how far the next result is. */
export function ScoreTotal({ scores, compact }) {
  const total = totalOf(scores);
  const { grade, status } = gradeFor(total);
  const [text, tone] = RESULT_CHIP[status];
  const next = NEXT.find(([min]) => total < min);
  return (
    <div aria-live="polite">
      <div className={compact ? "flex flex-wrap items-center gap-x-4 gap-y-1" : ""}>
        {!compact && <div className="text-ink-2">মোট নম্বর</div>}
        <div className="flex items-baseline gap-1.5">
          <span className={`font-bold leading-[1.1] ${compact ? "text-[2rem]" : "text-[4rem]"}`}>{bn(total)}</span>
          <span className="text-ink-3">/১০০</span>
        </div>
        <div className={`flex flex-wrap gap-2 ${compact ? "" : "mt-1.5"}`}>
          <Chip tone={tone}>গ্রেড {grade}</Chip>
          <Chip tone={tone} icon={tone === "g" || tone === "b" ? Check : undefined}>
            {text}
          </Chip>
        </div>
      </div>
      <div className={`flex gap-[3px] ${compact ? "mt-3" : "mt-5"}`} aria-hidden>
        {BANDS.map(([w, from, color]) => (
          <span key={from} className="h-2.5 rounded-[3px]" style={{ flex: w, background: color, opacity: total >= from && total < from + w + (from === 85 ? 1 : 0) ? 1 : 0.28 }} />
        ))}
      </div>
      <p className="k-sub mt-1.5">{next ? `আর ${bn(next[0] - total)} নম্বর পেলে ${next[1]} (${bn(next[0])})` : "সর্বোচ্চ গ্রেড, নিয়োগের যোগ্য"}</p>
    </div>
  );
}

const MEANS = { "A+": "নিয়োগ", A: "সনদ", "B+": "সনদ", B: "পর্যালোচনা", C: "আবার দিতে হবে", F: "আবার দিতে হবে" };

/** What each grade leads to; the current one stands out. */
export function GradeScale({ scores }) {
  const { grade } = gradeFor(totalOf(scores));
  return (
    <ul className="space-y-2.5 text-[0.9375rem]">
      {GRADES.map((g) => (
        <li key={g.value} aria-current={g.value === grade || undefined} className={`flex gap-3 ${g.value === grade ? "font-semibold text-brand" : ""}`}>
          <b className="w-8 font-semibold">{g.value}</b>
          <span className="flex-1">{g.range}</span>
          <span>{MEANS[g.value]}</span>
        </li>
      ))}
    </ul>
  );
}
