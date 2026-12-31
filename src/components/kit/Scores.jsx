import { bn } from "@/components/kit";

/** The four things a trainee is marked on, 25 each (scores.* in evaluation-model). */
export const SCORE_PARTS = [
  { key: "makhrajTajweed", short: "তাজবীদ", label: "মাখরাজ ও তাজবীদ" },
  { key: "childPsychologyPedagogy", short: "পাঠদান", label: "শিশু মনোবিজ্ঞান ও পাঠদান" },
  { key: "digitalClassroomTools", short: "টুলস", label: "ডিজিটাল ক্লাসরুম টুলস" },
  { key: "microTeachingDemo", short: "ডেমো", label: "মাইক্রো-টিচিং ডেমো" },
];

/** qualificationStatus → [text, chip tone] */
export const RESULT_CHIP = {
  hired: ["নিয়োগের যোগ্য", "g"],
  certified: ["সনদপ্রাপ্ত", "b"],
  "in-review": ["পর্যালোচনায়", "a"],
  "retake-needed": ["আবার দিতে হবে", "r"],
};

export const GRADES = [
  { value: "A+", range: "৮৫–১০০", color: "var(--good)" },
  { value: "A", range: "৭৫–৮৪", color: "var(--brand)" },
  { value: "B+", range: "৬৫–৭৪", color: "var(--brand)" },
  { value: "B", range: "৫০–৬৪", color: "var(--sun)" },
  { value: "C", range: "৪০–৪৯", color: "var(--bad)" },
  { value: "F", range: "০–৩৯", color: "var(--bad)" },
];

/** Four small bars side by side, for a table row. */
export function ScoreBars({ scores, className = "" }) {
  return (
    <span className={`grid grid-cols-4 gap-2.5 ${className}`}>
      {SCORE_PARTS.map((p) => {
        const n = Number(scores?.[p.key]) || 0;
        return (
          <span key={p.key} title={`${p.label}: ${bn(n)} / ২৫`}>
            <span className="sr-only">{p.label} </span>
            <span className="block text-sm font-semibold leading-tight">{bn(n)}</span>
            <span className="k-bar !mt-1 block !h-1">
              <i style={{ width: `${(n / 25) * 100}%` }} />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** The same four scores written out, for a detail panel or a scorecard. */
export function ScoreList({ scores }) {
  return (
    <ul className="space-y-3.5">
      {SCORE_PARTS.map((p) => {
        const n = Number(scores?.[p.key]) || 0;
        return (
          <li key={p.key}>
            <div className="mb-1.5 flex justify-between gap-3 text-[0.9375rem]">
              <span>{p.label}</span>
              <span className="whitespace-nowrap">
                <b className="font-bold">{bn(n)}</b> <span className="text-ink-3">/ ২৫</span>
              </span>
            </div>
            <div className="k-bar">
              <i style={{ width: `${(n / 25) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Average score and how many people got each grade. onPick(grade) turns the bars into a filter. */
export function GradeChart({ list, picked = "all", onPick }) {
  const total = list.length;
  const average = total ? Math.round((list.reduce((a, e) => a + (Number(e.totalScore) || 0), 0) / total) * 10) / 10 : 0;
  const counts = GRADES.map((g) => list.filter((e) => e.grade === g.value).length);
  const max = Math.max(1, ...counts);
  return (
    <section className="k-card grid items-end gap-x-10 gap-y-5 p-5 sm:p-6 md:grid-cols-[auto_minmax(0,1fr)]" aria-label="গ্রেড অনুযায়ী ফলাফল">
      <div className="md:pb-6">
        <div className="k-meta">গড় নম্বর</div>
        <div className="text-[2.75rem] font-bold leading-none">{total ? bn(average) : "–"}</div>
        <div className="k-meta mt-1">১০০-র মধ্যে</div>
      </div>
      <div className="grid grid-cols-6 items-end gap-2 sm:gap-3">
        {GRADES.map((g, i) => {
          const off = picked !== "all" && picked !== g.value;
          return (
            <button
              key={g.value}
              type="button"
              disabled={!onPick}
              aria-pressed={onPick ? picked === g.value : undefined}
              onClick={() => onPick?.(picked === g.value ? "all" : g.value)}
              className={`text-center transition-opacity ${onPick ? "cursor-pointer" : ""} ${off ? "opacity-40" : ""}`}
            >
              <span className="block text-[0.9375rem] font-bold">{bn(counts[i])}</span>
              <span className="mt-1 block rounded-t-[5px]" style={{ height: `${Math.max(3, (counts[i] / max) * 64)}px`, background: g.color }} />
              <span className="mt-1.5 block text-xs leading-tight">
                <b className="font-bold">{g.value}</b> <span className="text-ink-2 max-sm:block">{g.range}</span>
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
