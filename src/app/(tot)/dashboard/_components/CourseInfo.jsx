import Link from "next/link";
import { Check, Play } from "lucide-react";
import Modal from "@/components/panel/Modal";
import { Bar, Btn, KV, Who } from "@/components/kit";
import { formatAmount, formatDate, toBn, usableLink } from "../../_shared/format";

/** Every trainer on the course: the main instructor plus the trainer of each session. */
function trainersOf(course) {
  const byName = new Map();
  if (course.instructor?.trim()) byName.set(course.instructor.trim(), "");
  for (const m of course.curriculum || []) {
    const name = m.trainerName?.trim();
    if (name && !byName.get(name)) byName.set(name, m.trainerRole || "");
  }
  return [...byName].map(([name, role]) => ({ name, role }));
}

/** Facts of one bought course: schedule, trainers, what is included, and this trainee's own enrolment. */
export default function CourseInfo({ course, participant, payment, onClose }) {
  const trainers = trainersOf(course);
  const progress = Math.min(100, Math.max(0, Math.round(Number(participant?.progress) || 0)));
  const video = usableLink(course.videoUrl);

  return (
    <Modal title={course.name} sub={course.summary} onClose={onClose} width="max-w-2xl">
      <div className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
        <section>
          <h3 className="k-h3">সময়সূচি</h3>
          <KV k="শুরু">{[course.orientationDate, course.orientationTime].filter(Boolean).join(", ")}</KV>
          <KV k="ক্লাস">{course.routine}</KV>
          <KV k="মেয়াদ">{course.duration}</KV>
        </section>
        <section>
          <h3 className="k-h3">আপনার ভর্তি</h3>
          <KV k="ভর্তির তারিখ">{participant?.enrolledAt && formatDate(participant.enrolledAt)}</KV>
          <KV k="উপস্থিতি">{participant && `${toBn(participant.attendanceCount || 0)}টি ক্লাস`}</KV>
          <KV k="ফি">
            {payment && (
              <Link href={`/payments?invoice=${encodeURIComponent(payment.tranId)}`} className="text-brand underline-offset-2 hover:underline">
                {formatAmount(payment.amount, payment.currency)}, রসিদ দেখুন
              </Link>
            )}
          </KV>
          {progress > 0 && (
            <div className="pt-3 text-sm">
              <div className="mb-1.5 flex justify-between">
                <span className="text-ink-2">অগ্রগতি</span>
                <b className="font-semibold">{toBn(progress)}%</b>
              </div>
              <Bar value={progress} />
            </div>
          )}
        </section>
        {trainers.length > 0 && (
          <section>
            <h3 className="k-h3 mb-3">প্রশিক্ষক</h3>
            <div className="space-y-3">
              {trainers.map((t) => (
                <Who key={t.name} name={t.name} sub={t.role || null} />
              ))}
            </div>
          </section>
        )}
        {course.perks?.length > 0 && (
          <section>
            <h3 className="k-h3 mb-2">কোর্সে যা পাচ্ছেন</h3>
            <ul className="space-y-2 text-[0.9375rem]">
              {course.perks.map((perk, i) => (
                <li key={`${i}-${perk}`} className="flex gap-2.5">
                  <Check aria-hidden className="mt-1 size-4 shrink-0 text-good" strokeWidth={2.5} />
                  {perk}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {video && (
        <Btn icon={Play} href={video} external className="mt-6">
          কোর্স পরিচিতি ভিডিও
        </Btn>
      )}
    </Modal>
  );
}
