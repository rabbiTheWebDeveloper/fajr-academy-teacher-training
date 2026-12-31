import { Award, BookOpen, CreditCard, Printer, Video } from "lucide-react";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { ScoreList } from "@/components/kit/Scores";
import { Btn, Chip } from "@/components/kit";
import CopyButton from "../_shared/CopyButton";
import Certificate from "./Certificate";
import PrintButton from "./PrintButton";
import { canHaveCertificate, CERTIFICATE_MIN_SCORE, evalStatusInfo, formatDate, GRADE_SCALE, HELPLINE, toBn, traineeIdOf } from "../_shared/format";

const STEPS = [
  ["ক্লাস", "সব লাইভ ক্লাসে অংশ নিন।"],
  ["ডেমো", "মাইক্রো-টিচিং ডেমো ক্লাস নিন।"],
  ["নম্বর", "প্রশিক্ষক চারটি বিষয়ে মোট ১০০ নম্বরে মূল্যায়ন করবেন।"],
  ["সনদ", `${toBn(CERTIFICATE_MIN_SCORE)} বা তার বেশি পেলে সনদ পাবেন।`],
];

/** How scores map to grades and outcomes (the same table the instructors grade with). */
function GradeScale() {
  return (
    <section className="k-card k-pad">
      <h2 className="k-h3">কত পেলে কী</h2>
      <ul className="mt-1.5 divide-y divide-line-2">
        {GRADE_SCALE.map((g, i) => {
          const info = evalStatusInfo(g.status);
          return (
            <li key={g.grade} className="flex items-center gap-3 py-2">
              <b className="w-8 font-bold">{g.grade}</b>
              <span className="flex-1 text-sm text-ink-2">
                {toBn(g.min)}–{toBn(i === 0 ? 100 : GRADE_SCALE[i - 1].min - 1)}
              </span>
              <Chip tone={info.tone}>{info.label}</Chip>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Pending({ paid }) {
  return (
    <>
      <h1 className="k-h1">ফলাফল ও সনদ</h1>
      <p className="mb-5 text-ink-2">আপনার মূল্যায়ন এখনো হয়নি</p>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
        <section className="k-card k-pad">
          <h2 className="k-h2">সনদ পর্যন্ত চার ধাপ</h2>
          <ol className="mt-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-4">
                <span className="flex flex-col items-center">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft font-bold text-brand">{toBn(i + 1)}</span>
                  {i < STEPS.length - 1 && <span aria-hidden className="w-0.5 flex-1 bg-line" />}
                </span>
                <div className={i < STEPS.length - 1 ? "pb-6" : ""}>
                  <h3 className="font-semibold leading-8">{title}</h3>
                  <p className="text-ink-2">{text}</p>
                </div>
              </li>
            ))}
          </ol>
          <div className="mt-6 flex flex-wrap gap-2.5 border-t border-line-2 pt-5">
            {paid ? (
              <>
                <Btn v="p" icon={Video} href="/classes">
                  ক্লাস দেখুন
                </Btn>
                <Btn icon={BookOpen} href="/materials">
                  স্টাডি বুকস
                </Btn>
              </>
            ) : (
              <Btn v="gold" icon={CreditCard} href="/dashboard">
                ভর্তি শেষ করুন
              </Btn>
            )}
          </div>
        </section>
        <GradeScale />
      </div>
    </>
  );
}

export default function ResultsClient({ trainee, paid = false, evaluation = null, evaluations = [], courseNames = {}, settings = {} }) {
  if (!evaluation) return <Pending paid={paid} />;

  const status = evaluation.qualificationStatus;
  const info = evalStatusInfo(status);
  const eligible = canHaveCertificate(status);
  const date = evaluation.evaluatedAt || evaluation.createdAt;
  const evaluator = evaluation.instructorName || "প্রশিক্ষক";
  const number = eligible ? [settings.certificatePrefix, String(evaluation._id || "").slice(-8).toUpperCase()].filter(Boolean).join("-") : "";
  const courseName = evaluation.courseId ? courseNames[evaluation.courseId] || evaluation.courseId : "";
  const older = evaluations.filter((e) => e._id !== evaluation._id);

  return (
    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_460px] xl:grid-cols-[minmax(0,1fr)_500px] xl:gap-8">
      <div className="min-w-0 space-y-5">
        <div>
          <h1 className="text-[1.625rem] font-bold leading-[1.3] sm:text-[2.125rem]">{info.title}</h1>
          <p className="mt-1 text-ink-2">{[`${evaluator} মূল্যায়ন করেছেন`, formatDate(date), courseName].filter(Boolean).join(", ")}</p>
        </div>

        <section className="k-card k-pad" aria-label="নম্বর">
          <div className="mb-5 flex items-center gap-5 border-b border-line-2 pb-5 sm:gap-6">
            <span className="text-[3.5rem] font-bold leading-none sm:text-[4.125rem]">{toBn(evaluation.totalScore ?? 0)}</span>
            <div>
              <div className="flex flex-wrap gap-2">
                <Chip tone="b">গ্রেড {evaluation.grade || "–"}</Chip>
                <Chip tone={info.tone}>{info.label}</Chip>
              </div>
              <p className="k-sub mt-1.5">১০০-র মধ্যে। সনদের জন্য লাগে {toBn(CERTIFICATE_MIN_SCORE)}</p>
            </div>
          </div>
          <ScoreList scores={evaluation.scores} />
        </section>

        {evaluation.remarks && (
          <section className="k-card k-pad">
            <h2 className="k-h3">প্রশিক্ষকের পরামর্শ</h2>
            <p className="mt-1 whitespace-pre-line leading-relaxed">{evaluation.remarks}</p>
          </section>
        )}

        {older.length > 0 && (
          <section className="k-card k-pad">
            <h2 className="k-h3">আগের মূল্যায়ন</h2>
            <ul className="mt-1.5 divide-y divide-line-2">
              {older.map((e) => {
                const past = evalStatusInfo(e.qualificationStatus);
                return (
                  <li key={e._id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5">
                    <b className="w-16 font-bold">
                      {toBn(e.totalScore ?? 0)}, {e.grade}
                    </b>
                    <span className="min-w-0 flex-1 text-sm text-ink-2">{[formatDate(e.evaluatedAt || e.createdAt), courseNames[e.courseId] || e.courseId].filter(Boolean).join(", ")}</span>
                    <Chip tone={past.tone}>{past.label}</Chip>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>

      <div className="space-y-5">
        {eligible ? (
          <div>
            <Certificate
              name={trainee.fullName}
              traineeId={traineeIdOf(trainee)}
              course={courseName}
              grade={evaluation.grade}
              score={evaluation.totalScore ?? 0}
              status={status}
              number={number}
              date={date}
              evaluator={evaluator}
              institute={settings.instituteName || "Fajr Academy"}
            />
            <div className="mt-4 flex flex-wrap gap-2.5">
              <PrintButton icon={<Printer aria-hidden />}>সনদ ডাউনলোড বা প্রিন্ট</PrintButton>
              <CopyButton text={number} label="সনদ নম্বর কপি" size="lg" />
            </div>
            <p className="k-hint">প্রিন্টের ঘরে “Save as PDF” বেছে নিলে ফাইল হিসেবে থাকবে।</p>
          </div>
        ) : (
          <section className="k-card flex gap-4 px-5 py-5 sm:px-6">
            <Award aria-hidden className="size-7 shrink-0 text-ink-3" strokeWidth={1.7} />
            <div>
              <h2 className="k-h3">সনদ এখনো হয়নি</h2>
              <p className="k-sub mt-0.5">{toBn(CERTIFICATE_MIN_SCORE)} বা তার বেশি নম্বর পেলে সনদ এখানে আসবে।</p>
            </div>
          </section>
        )}
        <section className="k-card k-pad">
          <h2 className="k-h3">এরপর কী?</h2>
          <p className="mb-4 mt-0.5 text-ink-2">{info.next}</p>
          <Btn icon={WhatsAppIcon} href={HELPLINE.whatsapp} external>
            একাডেমিতে যোগাযোগ করুন
          </Btn>
        </section>
        <GradeScale />
      </div>
    </div>
  );
}
