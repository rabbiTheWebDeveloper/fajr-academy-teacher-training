'use client';

import { useMemo, useState } from "react";
import { CalendarClock, Check, Copy, Film, Pencil, Plus, Video } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import Modal from "@/components/panel/Modal";
import { LinkForm } from "@/components/panel/Timeline";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Bar, Btn, Chip, Empty, Tabs, bn } from "@/components/kit";
import { batchShort, courseShort } from "@/lib/batch";
import { clockRange, courseHorizon, dayMonth, relDay, untilText } from "@/lib/horizon";
import { useNow } from "@/app/(tot)/_shared/use-now";
import CourseSettingsForm from "../../_shared/CourseSettingsForm";
import ErrorBanner from "../../_shared/ErrorBanner";
import { Toast, useToast } from "../../_shared/feedback";
import { apiFetch } from "../../_shared/api";

const CHECKLIST = [
  ["mic", "মাইক্রোফোন ও সাউন্ড ঠিক আছে"],
  ["camera", "ক্যামেরা ও সামনের আলো ঠিক আছে"],
  ["tablet", "ডিজিটাল পেন বা ড্রয়িং প্যাড লাগানো"],
  ["slides", "তাজবীদ স্লাইড ও লেসন শিট খোলা"],
  ["audioShare", "কম্পিউটারের সাউন্ড শেয়ার পরীক্ষা"],
];
const LINK = {
  meetLink: { label: "এই ক্লাসের মিট লিংক", placeholder: "https://meet.google.com/…", icon: Video, done: "মিট লিংক যোগ হয়েছে।" },
  recordingUrl: { label: "রেকর্ডিং লিংক", placeholder: "https://…", icon: Film, done: "রেকর্ডিং যোগ হয়েছে।" },
};

/** ২ দিন ৩ ঘণ্টা / ২ ঘণ্টা ১৪ মিনিট / ১৪ মিনিট */

export default function LiveClient({ initialCourses = [], now: serverNow, loadError = null }) {
  const now = useNow() ?? serverNow;
  const [courses, setCourses] = useState(initialCourses);
  const [editingId, setEditingId] = useState(null);
  const [linkFor, setLinkFor] = useState(null); // `${courseId}:${moduleNo}` whose link box is open
  const [tab, setTab] = useState("ahead");
  const [copied, setCopied] = useState(false);
  // Personal pre-class checklist: local to this tab only, never saved.
  const [checklist, setChecklist] = useState({});
  const { toast, showToast, hideToast } = useToast();

  const minute = Math.floor(now / 60000) * 60000;
  const rows = useMemo(() => {
    const list = courses.flatMap((course) => courseHorizon(course, minute).sessions.map((s) => ({ ...s, course, id: `${course.courseId}:${s.module.moduleNo}` })));
    const time = (s) => s.when?.at ?? Infinity;
    return {
      ahead: list.filter((s) => s.state !== "held").sort((a, b) => (time(a) === time(b) ? 0 : time(a) - time(b))),
      held: list.filter((s) => s.state === "held").sort((a, b) => (b.when?.at || 0) - (a.when?.at || 0)),
    };
  }, [courses, minute]);
  const hero = rows.ahead.find((s) => s.state === "live") || rows.ahead.find((s) => s.when) || null;
  const list = tab === "ahead" ? rows.ahead.filter((s) => s !== hero) : rows.held;
  const doneCount = CHECKLIST.filter(([key]) => checklist[key]).length;
  const editing = courses.find((c) => c.courseId === editingId);

  const replaceCourse = (updated) => {
    if (updated?.courseId) setCourses((all) => all.map((c) => (c.courseId === updated.courseId ? { ...c, ...updated } : c)));
  };

  const handleCopy = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      showToast(`লিংক কপি করা যায়নি। নিজে কপি করুন: ${link}`, "error");
    }
  };

  const saveLink = async (row, field, url) => {
    try {
      const data = await apiFetch("/api/instructor/courses", {
        method: "PATCH",
        body: { courseId: row.course.courseId, curriculum: [{ moduleNo: row.module.moduleNo, [field]: url }] },
      });
      replaceCourse(data.course);
      setLinkFor(null);
      showToast(LINK[field].done);
    } catch (err) {
      showToast(err.message || "লিংক সংরক্ষণ করা যায়নি।", "error");
    }
  };

  const linkForm = (row, field) => <LinkForm {...LINK[field]} initial={row.module[field] || ""} onCancel={() => setLinkFor(null)} onSave={(url) => saveLink(row, field, url)} />;

  return (
    <div>
      <PageHeader title="লাইভ ক্লাস" sub="ক্লাস শুরুর আগে লিংক ও যন্ত্রপাতি দেখে নিন" />
      <ErrorBanner message={loadError} />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0">
          <section className="rounded-2xl bg-[#101e4b] p-5 text-[#fff] sm:px-[1.875rem] sm:py-7" aria-label="পরের ক্লাস">
            {hero ? (
              <>
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <span className="font-semibold text-[#f3c969]">
                    {courseShort(hero.course)}, {[relDay(hero.when.at, now), clockRange(hero.when)].filter(Boolean).join(" ")}
                  </span>
                  <span className="text-sm">{bn(hero.course.enrolledCount ?? 0)} জনের ভর্তি নিশ্চিত</span>
                </div>
                <h2 className="mt-2 text-[1.375rem] font-bold leading-[1.35] sm:text-[1.75rem]">{hero.module.title}</h2>
                <div className="my-5">
                  {hero.state === "live" ? (
                    <div className="text-[2rem] font-bold leading-tight sm:text-[3.25rem]">ক্লাস এখন চলছে</div>
                  ) : hero.when.hasTime ? (
                    <>
                      <div className="text-sm text-[#b9c4e8]">ক্লাস শুরু হতে</div>
                      <div className="text-[2rem] font-bold leading-tight sm:text-[3.25rem]">{untilText(hero.when.at - now)}</div>
                    </>
                  ) : (
                    <div className="text-xl font-semibold">সময় এখনো ঠিক হয়নি</div>
                  )}
                </div>
                {linkFor === hero.id ? (
                  <div className="rounded-xl bg-surface p-4 text-ink">{linkForm(hero, "meetLink")}</div>
                ) : (
                  <div className="flex flex-wrap gap-2.5">
                    {hero.meetLink ? (
                      <>
                        <Btn v="gold" icon={Video} href={hero.meetLink} external>
                          ক্লাস শুরু করুন
                        </Btn>
                        <Btn v="sky" icon={copied ? Check : Copy} onClick={() => handleCopy(hero.meetLink)}>
                          {copied ? "কপি হয়েছে" : "মিট লিংক কপি"}
                        </Btn>
                      </>
                    ) : (
                      <Btn v="gold" icon={Plus} onClick={() => setLinkFor(hero.id)}>
                        মিট লিংক যোগ করুন
                      </Btn>
                    )}
                    {hero.course.whatsappLink && (
                      <Btn v="sky" icon={WhatsAppIcon} href={hero.course.whatsappLink} external>
                        WhatsApp গ্রুপ
                      </Btn>
                    )}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 className="text-[1.375rem] font-bold sm:text-[1.75rem]">সামনে কোনো ক্লাস ঠিক করা নেই</h2>
                <p className="mb-5 mt-1.5 text-[#b9c4e8]">কারিকুলামে ক্লাসের তারিখ দিলে এখানে সময় গোনা শুরু হবে।</p>
                <Btn v="gold" icon={CalendarClock} href="/instructor/curriculum">
                  ক্লাসের তারিখ দিন
                </Btn>
              </>
            )}
          </section>

          <Tabs
            label="ক্লাস"
            className="mb-3.5 mt-6"
            value={tab}
            onChange={(id) => {
              setTab(id);
              setLinkFor(null);
            }}
            items={[
              { id: "ahead", label: "সামনের ক্লাস", count: rows.ahead.length - (hero ? 1 : 0) },
              { id: "held", label: "শেষ হয়েছে", count: rows.held.length },
            ]}
          />
          <div className="k-card">
            {list.length === 0 ? (
              <Empty icon={CalendarClock} title={tab === "ahead" ? "সামনে আর কোনো ক্লাস নেই" : "এখনো কোনো ক্লাস শেষ হয়নি"} className="!py-9" />
            ) : (
              list.map((row) => {
                const field = tab === "ahead" ? "meetLink" : "recordingUrl";
                const link = tab === "ahead" ? row.meetLink : row.recordingUrl;
                return (
                  <div key={row.id} className="border-b border-line-2 px-4 py-3.5 last:border-0 sm:px-5">
                    <div className="grid items-center gap-x-4 gap-y-0.5 sm:grid-cols-[130px_minmax(0,1fr)_84px_auto]">
                      <div className="font-bold">
                        {row.when ? dayMonth(row.when.at) : row.dateText || "তারিখ ঠিক হয়নি"}
                        <span className="ml-2 text-sm font-normal text-ink-2 sm:hidden">{batchShort(row.course.courseId)}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold leading-snug">{row.module.title}</div>
                        <div className="k-meta">{[row.when && clockRange(row.when), row.module.trainerName].filter(Boolean).join(", ")}</div>
                        {["postponed", "cancelled"].includes(row.state) && (
                          <Chip tone="a" className="mt-1">
                            {row.state === "postponed" ? "স্থগিত" : "বাতিল"}
                          </Chip>
                        )}
                      </div>
                      <span className="max-sm:hidden">{courseShort(row.course).replace(" ব্যাচ", "")}</span>
                      <span className="flex gap-2 max-sm:mt-2 sm:justify-end">
                        {link ? (
                          <>
                            <Btn size="sm" icon={tab === "ahead" ? Video : Film} href={link} external>
                              {tab === "ahead" ? "মিট খুলুন" : "রেকর্ডিং"}
                            </Btn>
                            <button type="button" className="k-btn ic sm" onClick={() => setLinkFor(linkFor === row.id ? null : row.id)} aria-label={`${row.module.title}: লিংক বদলান`} title="লিংক বদলান">
                              <Pencil />
                            </button>
                          </>
                        ) : (
                          <Btn size="sm" icon={Plus} onClick={() => setLinkFor(linkFor === row.id ? null : row.id)}>
                            {tab === "ahead" ? "লিংক দিন" : "রেকর্ডিং দিন"}
                          </Btn>
                        )}
                      </span>
                    </div>
                    {linkFor === row.id && <div className="mt-3">{linkForm(row, field)}</div>}
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="space-y-5">
          <section className="k-card k-pad">
            <div className="flex items-baseline justify-between">
              <h2 className="k-h2">ক্লাসের আগে</h2>
              <span className="font-semibold text-brand">
                {bn(doneCount)}/{bn(CHECKLIST.length)}
              </span>
            </div>
            <Bar value={(doneCount / CHECKLIST.length) * 100} className="mb-2 mt-3" />
            <ul>
              {CHECKLIST.map(([key, label]) => (
                <li key={key} className="border-t border-line-2 first:border-0">
                  <label className={`flex min-h-[50px] cursor-pointer items-center gap-3.5 ${checklist[key] ? "text-ink-2" : "font-medium"}`}>
                    <input type="checkbox" checked={Boolean(checklist[key])} onChange={() => setChecklist((prev) => ({ ...prev, [key]: !prev[key] }))} className="size-[22px] accent-[var(--good)]" />
                    {label}
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-1.5 flex items-center justify-between gap-3">
              <p className="k-meta">এই তালিকা শুধু আপনার জন্য, কোথাও জমা হয় না।</p>
              {doneCount > 0 && (
                <Btn v="q" size="sm" onClick={() => setChecklist({})}>
                  নতুন করে
                </Btn>
              )}
            </div>
          </section>

          <section className="k-card px-5 pb-2 pt-5 sm:px-6">
            <h2 className="k-h2 mb-2.5">ব্যাচের লিংক ও রুটিন</h2>
            {courses.length === 0 && <p className="k-sub pb-4">চালু কোনো ব্যাচ নেই।</p>}
            {courses.map((c) => (
              <div key={c.courseId} className="flex items-start gap-3 border-t border-line-2 py-3.5">
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{courseShort(c)}</div>
                  <p className="k-sub">{c.routine || "রুটিন দেওয়া হয়নি"}</p>
                  <p className="k-meta mt-0.5">{[c.meetLink ? "মিট লিংক আছে" : "মিট লিংক নেই", c.whatsappLink ? "WhatsApp গ্রুপ আছে" : "WhatsApp গ্রুপ নেই"].join(", ")}</p>
                </div>
                <button type="button" className="k-btn ic sm" onClick={() => setEditingId(c.courseId)} aria-label={`${courseShort(c)}: লিংক ও রুটিন বদলান`} title="বদলান">
                  <Pencil />
                </button>
              </div>
            ))}
          </section>
        </div>
      </div>

      {editing && (
        <Modal title="ব্যাচের লিংক ও রুটিন" sub={editing.name} width="max-w-xl" onClose={() => setEditingId(null)}>
          <CourseSettingsForm
            key={editing.courseId}
            course={editing}
            onCancel={() => setEditingId(null)}
            onSaved={(course) => {
              replaceCourse(course);
              setEditingId(null);
              showToast("ব্যাচের লিংক ও রুটিন আপডেট হয়েছে।");
            }}
          />
        </Modal>
      )}
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
