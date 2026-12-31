"use client";

import { useState } from "react";
import { CalendarClock, ChevronDown, Info, Play, RefreshCw, Video } from "lucide-react";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Btn, Chip, Empty, Note, Tabs } from "@/components/kit";
import { courseShort } from "@/lib/batch";
import { clockRange, courseSessions, longDate, relDay, untilText } from "@/lib/horizon";
import CopyButton from "../_shared/CopyButton";
import NoticeList from "../_shared/NoticeList";
import PaymentRequiredCard from "../_shared/PaymentRequiredCard";
import { StopDot, stopState } from "../_shared/course-stop";
import { useNow } from "../_shared/use-now";
import { toBn, usableLink } from "../_shared/format";

const RULES = [
  "ক্লাস শুরুর ৫ মিনিট আগে লিংকে ঢুকুন।",
  "ভর্তির সময় দেওয়া পুরো নাম দিয়ে যোগ দিন, নম্বর বা ফোনের নাম দিয়ে নয়।",
  "মাইক্রো-টিচিং অনুশীলনের সময় ক্যামেরা চালু রাখুন।",
  "ক্লাস বা গ্রুপের লিংক কাউকে দেবেন না।",
];

/** Description and recorded lessons of one class, opened on demand. */
function ClassDetails({ module: m }) {
  const lessons = m.lessons || [];
  if (!m.description && lessons.length === 0) return null;
  return (
    <details className="group mt-3">
      <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-brand [&::-webkit-details-marker]:hidden">
        {lessons.length ? `বিস্তারিত ও ${toBn(lessons.length)}টি লেসন` : "বিস্তারিত"}
        <ChevronDown aria-hidden className="size-4 transition-transform group-open:rotate-180" />
      </summary>
      {m.description && <p className="mt-2 max-w-3xl text-[0.9375rem] leading-relaxed text-ink-2">{m.description}</p>}
      {lessons.length > 0 && (
        <ol className="mt-3 divide-y divide-line-2 rounded-[10px] bg-sunk px-4 text-sm">
          {lessons.map((l, i) => {
            const video = usableLink(l.videoUrl);
            return (
              <li key={l._id || i} className="flex items-center justify-between gap-4 py-2.5">
                <span className="min-w-0">
                  {toBn(l.lessonNo ?? i + 1)}. {l.title}
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  {l.duration && <span className="text-ink-2">{toBn(l.duration)}</span>}
                  {video && (
                    <a href={video} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
                      ভিডিও
                    </a>
                  )}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </details>
  );
}

function ClassRow({ session: s, isCurrent, now, last }) {
  const m = s.module;
  const off = s.state === "cancelled" || s.state === "postponed";
  const held = s.state === "held";
  // After a class only its own room link still makes sense; the shared batch link is for the next one.
  const join = s.meetLink && !off && (!held || s.hasOwnMeetLink) ? s.meetLink : "";
  const near = s.when ? relDay(s.when.at, now) : "";
  const day = !s.when ? s.displayDate || "তারিখ পরে জানানো হবে" : ["আজ", "আগামীকাল", "গতকাল"].includes(near) ? `${near}, ${longDate(s.when.at)}` : longDate(s.when.at);

  return (
    <li className="flex gap-3 sm:gap-5">
      <StopDot state={stopState(s.state, isCurrent)} line={!last} />
      <article className={`k-card mb-3.5 min-w-0 flex-1 px-4 py-4 sm:px-6 sm:py-5 ${isCurrent ? "!border-brand ring-1 ring-brand" : ""}`}>
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3.5">
          <div className="min-w-0 flex-[1_1_18rem]">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className={`text-sm font-semibold ${isCurrent ? "text-brand" : "text-ink-2"}`}>{s.name}</span>
              {s.state === "live" && <Chip tone="r">এখন চলছে</Chip>}
              {s.state === "postponed" && <Chip tone="a">স্থগিত, নতুন তারিখ জানানো হবে</Chip>}
              {s.state === "cancelled" && <Chip>বাতিল</Chip>}
            </div>
            <h2 className={`mt-0.5 text-[1.125rem] font-semibold leading-snug sm:text-xl ${s.state === "cancelled" ? "text-ink-2 line-through" : ""}`}>{m.title}</h2>
            {m.subtitle && m.subtitle !== m.title && <p className="text-ink-2">{m.subtitle}</p>}
            <p className="mt-1 text-ink-2">{[day, s.when ? clockRange(s.when) : m.sessionTime].filter(Boolean).join(", ")}</p>
            {m.trainerName && <p className="k-sub">প্রশিক্ষক: {[m.trainerName, m.trainerRole].filter(Boolean).join(", ")}</p>}
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {isCurrent && s.state === "upcoming" && s.when?.hasTime && (
              <div className="mr-1 leading-tight max-sm:w-full sm:text-right">
                <div className="k-meta">শুরু হতে</div>
                <div className="font-bold">{untilText(s.when.at - now)}</div>
              </div>
            )}
            {s.recordingUrl && (
              <Btn icon={Play} href={s.recordingUrl} external>
                রেকর্ডিং দেখুন
              </Btn>
            )}
            {join && (isCurrent || held) ? (
              <>
                <Btn v={isCurrent ? "p" : undefined} icon={Video} href={join} external>
                  {isCurrent ? "ক্লাসে যোগ দিন" : "ক্লাসের লিংক"}
                </Btn>
                {isCurrent && <CopyButton text={join} iconOnly title="ক্লাসের লিংক কপি করুন" />}
              </>
            ) : join ? (
              <Btn size="sm" icon={Video} href={join} external>
                ক্লাসের লিংক
              </Btn>
            ) : (
              !off && !s.recordingUrl && <span className="k-sub">{held ? "রেকর্ডিং এখনো আসেনি" : "লিংক ক্লাসের আগে আসবে"}</span>
            )}
          </div>
        </div>
        {isCurrent && m.topics?.length > 0 && (
          <div className="mt-4 border-t border-line-2 pt-4">
            <h3 className="font-semibold">যা শিখবেন</h3>
            <ul className="mt-2 flex flex-wrap gap-2">
              {m.topics.map((t, i) => (
                <li key={`${i}-${t}`}>
                  <Chip className="!h-auto min-h-[26px] !whitespace-normal py-1 !leading-snug">{t}</Chip>
                </li>
              ))}
            </ul>
          </div>
        )}
        <ClassDetails module={m} />
      </article>
    </li>
  );
}

/** Every class of the trainee's OWN enrolled course(s): when, with whom, how to join, and the recordings. */
export default function ClassesClient({ courses: initialCourses = [], notices: initialNotices = [], paid: initialPaid = false, now: serverNow, primaryCourseId = "", lastAttempt = null }) {
  const now = useNow() ?? serverNow;
  const [courses, setCourses] = useState(initialCourses);
  const [notices, setNotices] = useState(initialNotices);
  const [paid, setPaid] = useState(initialPaid);
  const [courseId, setCourseId] = useState(initialCourses[0]?.courseId || "");
  const [tab, setTab] = useState("all");
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState("");

  const course = courses.find((c) => c.courseId === courseId) || courses[0] || null;

  const handleRefresh = async () => {
    setRefreshing(true);
    setRefreshError("");
    try {
      const res = await fetch("/api/tot/classes", { cache: "no-store" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setRefreshError(data?.message || "নতুন সময়সূচি আনা যায়নি। আবার চেষ্টা করুন।");
      } else {
        setPaid(Boolean(data.paid));
        setCourses(data.courses || []);
        setNotices(data.notices || []);
      }
    } catch {
      setRefreshError("সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    } finally {
      setRefreshing(false);
    }
  };

  const { sessions, current } = course ? courseSessions(course, now) : { sessions: [], current: null };
  const held = sessions.filter((s) => s.state === "held");
  const ahead = sessions.filter((s) => s.state !== "held" && s.state !== "cancelled");
  const list = tab === "held" ? held : tab === "ahead" ? ahead : sessions;
  const whatsapp = usableLink(course?.whatsappLink);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="k-h1">ক্লাস</h1>
          <p className="text-ink-2">{paid && course ? [courseShort(course), course.routine].filter(Boolean).join(", ") : "ক্লাসের তারিখ, লিংক ও রেকর্ডিং"}</p>
        </div>
        {paid && (
          <div className="flex flex-wrap items-center gap-2.5">
            {courses.length > 1 && (
              <select
                value={course?.courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setTab("all");
                }}
                aria-label="কোর্স"
                className="k-inp !w-auto max-w-60"
              >
                {courses.map((c) => (
                  <option key={c.courseId} value={c.courseId}>
                    {courseShort(c)}
                  </option>
                ))}
              </select>
            )}
            {whatsapp && (
              <Btn icon={WhatsAppIcon} href={whatsapp} external>
                WhatsApp গ্রুপ
              </Btn>
            )}
            <Btn size="ic" icon={RefreshCw} spin={refreshing} onClick={handleRefresh} disabled={refreshing} aria-label="সময়সূচি রিফ্রেশ করুন" title="সময়সূচি রিফ্রেশ করুন" />
          </div>
        )}
      </div>

      {refreshError && (
        <Note tone="r" role="alert" className="mb-4">
          {refreshError}
        </Note>
      )}

      {!paid ? (
        <PaymentRequiredCard courseId={primaryCourseId} lastAttempt={lastAttempt} />
      ) : !course ? (
        <Note tone="b" icon={Info} title="কোর্সের তথ্য এখনো আসেনি">
          কিছুক্ষণ পর আবার দেখুন, তাতেও না এলে নিচের হেল্পলাইনে জানান।
        </Note>
      ) : sessions.length === 0 ? (
        <div className="k-card">
          <Empty icon={CalendarClock} title="ক্লাসের তালিকা এখনো আসেনি">
            {[course.orientationDate && `ওরিয়েন্টেশন ${[course.orientationDate, course.orientationTime].filter(Boolean).join(", ")}।`, "তারিখ ঠিক হলে এখানে সব ক্লাস দেখতে পাবেন।"].filter(Boolean).join(" ")}
          </Empty>
        </div>
      ) : (
        <>
          <Tabs
            label="ক্লাস"
            className="mb-5"
            value={tab}
            onChange={setTab}
            items={[
              { id: "all", label: "সব", count: sessions.length },
              { id: "ahead", label: "সামনে", count: ahead.length },
              { id: "held", label: "শেষ হয়েছে", count: held.length },
            ]}
          />
          {list.length === 0 ? (
            <div className="k-card">
              <Empty icon={CalendarClock} title={tab === "held" ? "এখনো কোনো ক্লাস শেষ হয়নি" : "সামনে আর কোনো ক্লাস নেই"} />
            </div>
          ) : (
            <ol>
              {list.map((s, i) => (
                <ClassRow key={s.key} session={s} isCurrent={s.key === current?.key} now={now} last={i === list.length - 1} />
              ))}
            </ol>
          )}
        </>
      )}

      <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        <NoticeList notices={notices} />
        <section className="k-card k-pad">
          <h2 className="k-h2">ক্লাসে যোগ দেওয়ার নিয়ম</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-ink-2 marker:text-ink-3">
            {RULES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
