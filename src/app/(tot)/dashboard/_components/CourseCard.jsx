import { Info, Play } from "lucide-react";
import { Btn, Chip, Empty, bn } from "@/components/kit";
import { clockRange, courseSessions, relDay } from "@/lib/horizon";
import { StopDot, stopState } from "../../_shared/course-stop";

/** The course as a line of classes: what is done (with its recording), what is next, what is ahead. */
export default function CourseCard({ course, now, onInfo }) {
  const { sessions, current, held } = courseSessions(course, now);
  return (
    <section className="k-card k-pad">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="k-h2">আপনার কোর্স</h2>
        {sessions.length > 0 && <span className="k-sub">{`${bn(sessions.length)}টি ক্লাসের মধ্যে ${bn(held)}টি শেষ`}</span>}
      </div>
      {sessions.length === 0 ? (
        <Empty title="ক্লাসের তালিকা এখনো আসেনি" className="!py-6">
          তারিখ ঠিক হলে এখানে সব ক্লাস দেখতে পাবেন।
        </Empty>
      ) : (
        <ol>
          {sessions.map((s, i) => {
            const isCurrent = s.key === current?.key;
            const day = s.when ? relDay(s.when.at, now) : s.displayDate || "তারিখ পরে জানানো হবে";
            return (
              <li key={s.key} className="flex gap-4">
                <StopDot state={stopState(s.state, isCurrent)} line={i < sessions.length - 1} />
                <div className={`flex min-w-0 flex-1 flex-wrap items-start justify-between gap-x-4 gap-y-2 ${i < sessions.length - 1 ? "pb-5" : ""}`}>
                  <div className="min-w-0 flex-[1_1_13rem]">
                    <h3 className={`font-semibold leading-snug ${isCurrent || s.state === "held" ? "" : "text-ink-2"}`}>{s.module.title}</h3>
                    <p className="k-sub mt-0.5">{[isCurrent ? [day, clockRange(s.when)].filter(Boolean).join(" ") : day, s.module.trainerName].filter(Boolean).join(", ")}</p>
                  </div>
                  {s.state === "held" && s.recordingUrl ? (
                    <Btn size="sm" icon={Play} href={s.recordingUrl} external>
                      রেকর্ডিং দেখুন
                    </Btn>
                  ) : s.state === "live" ? (
                    <Chip tone="r">এখন চলছে</Chip>
                  ) : isCurrent ? (
                    <Chip tone="b">{day === "আজ" ? "আজ" : "পরের ক্লাস"}</Chip>
                  ) : s.state === "postponed" ? (
                    <Chip tone="a">স্থগিত</Chip>
                  ) : s.state === "cancelled" ? (
                    <Chip>বাতিল</Chip>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="mt-5 flex flex-wrap gap-2.5 border-t border-line-2 pt-4">
        <Btn size="sm" href="/classes">
          ক্লাসের বিস্তারিত
        </Btn>
        <Btn size="sm" icon={Info} onClick={onInfo}>
          কোর্সের তথ্য
        </Btn>
      </div>
    </section>
  );
}
