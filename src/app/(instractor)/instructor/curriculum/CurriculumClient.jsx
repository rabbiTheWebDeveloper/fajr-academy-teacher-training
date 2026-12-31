'use client';

import { useState } from "react";
import { BookOpen, ChevronLeft, Clock, X } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import FormField from "@/components/panel/FormField";
import { Btn, Chip, Empty, bn } from "@/components/kit";
import { courseShort } from "@/lib/batch";
import { clockRange, courseHorizon, dayMonth, relDay } from "@/lib/horizon";
import { liveDateText, sessionDateText, sessionInputs, sessionTimeText } from "@/lib/session-date";
import CourseSettingsForm from "../../_shared/CourseSettingsForm";
import ErrorBanner from "../../_shared/ErrorBanner";
import { FlashMessage, useFlash } from "../../_shared/Flash";
import { Toast, useConfirm, useToast } from "../../_shared/feedback";
import { apiFetch } from "../../_shared/api";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const formOf = (m) => ({ ...sessionInputs(m), trainerName: m.trainerName || "", trainerRole: m.trainerRole || "", topics: m.topics || [] });

/** Everything an instructor may change on one module. Keyed per course + module by the parent. */
function ModuleEditor({ courseId, session, now, onSaved, onDirty, onBack }) {
  const { module, when, state } = session;
  const [initial, setInitial] = useState(() => formOf(module));
  const [values, setValues] = useState(initial);
  const [topic, setTopic] = useState("");
  const [isSaving, setIsSaving] = useState(false);
  const { flash, show, clear } = useFlash();

  const change = (patch) => {
    const next = { ...values, ...patch };
    setValues(next);
    onDirty(!same(next, initial));
  };
  const dirty = !same(values, initial) || topic.trim() !== "";
  const addTopic = () => {
    const t = topic.trim();
    if (t && !values.topics.includes(t)) change({ topics: [...values.topics, t] });
    setTopic("");
  };

  const handleSave = async (e) => {
    e.preventDefault();
    clear();
    if (values.end && !values.start) return show("error", "আগে শুরুর সময় দিন।");
    if (values.end && values.end <= values.start) return show("error", "শেষের সময় শুরুর সময়ের পরে হতে হবে।");
    const topics = topic.trim() && !values.topics.includes(topic.trim()) ? [...values.topics, topic.trim()] : values.topics;
    const patch = { moduleNo: module.moduleNo, trainerName: values.trainerName.trim(), trainerRole: values.trainerRole.trim(), topics };
    // The stored date / time text is only rewritten when it was changed here.
    if (values.date !== initial.date) {
      patch.sessionDate = sessionDateText(values.date);
      patch.liveDate = liveDateText(values.date);
    }
    if (values.start !== initial.start || values.end !== initial.end) patch.sessionTime = sessionTimeText(values.start, values.end);
    setIsSaving(true);
    try {
      const data = await apiFetch("/api/instructor/courses", { method: "PATCH", body: { courseId, curriculum: [patch] } });
      const saved = formOf((data.course?.curriculum || []).find((m) => m.moduleNo === module.moduleNo) || module);
      setInitial(saved);
      setValues(saved);
      setTopic("");
      onDirty(false);
      onSaved(data.course);
    } catch (err) {
      show("error", err.message || "মডিউল সংরক্ষণ করা যায়নি।");
    } finally {
      setIsSaving(false);
    }
  };

  const day = when ? relDay(when.at, now) : "";
  const lessons = module.lessons || [];
  return (
    <form onSubmit={handleSave} className="k-card k-pad">
      <button type="button" onClick={onBack} className="k-act mb-2 !w-auto !text-brand lg:hidden">
        <ChevronLeft /> সব মডিউল
      </button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-brand">মডিউল {bn(module.moduleNo)}</div>
          <h2 className="text-[1.25rem] font-bold leading-snug sm:text-[1.4375rem]">{module.title}</h2>
        </div>
        {state === "held" ? <Chip>শেষ হয়েছে</Chip> : state === "live" ? <Chip tone="g">এখন চলছে</Chip> : when && <Chip tone="b" icon={Clock}>{day}</Chip>}
      </div>
      {module.description && <p className="mt-2 text-ink-2">{module.description}</p>}

      <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <FormField
          label="তারিখ"
          type="date"
          className="col-span-2"
          value={values.date}
          onChange={(v) => change({ date: v })}
          hint={values.date ? liveDateText(values.date) : [module.liveDate || module.sessionDate, "তারিখ বেছে নিন"].filter(Boolean).join(", ")}
        />
        <FormField label="শুরু" type="time" value={values.start} onChange={(v) => change({ start: v })} />
        <FormField label="শেষ" type="time" value={values.end} onChange={(v) => change({ end: v })} />
        <FormField label="ট্রেইনার" className="col-span-2" value={values.trainerName} onChange={(v) => change({ trainerName: v })} />
        <FormField label="ট্রেইনারের পদবি" className="col-span-2" value={values.trainerRole} onChange={(v) => change({ trainerRole: v })} />
      </div>

      <div className="mt-5">
        <label htmlFor="new-topic" className="k-lab">
          এই ক্লাসের বিষয়
        </label>
        {values.topics.length > 0 && (
          <ul className="mb-2.5 flex flex-wrap gap-2">
            {values.topics.map((t, i) => (
              <li key={`${t}-${i}`} className="flex max-w-full items-center rounded-md bg-brand-soft text-sm font-semibold text-brand">
                <span className="min-w-0 py-1 pl-2.5 wrap-break-word">{t}</span>
                <button type="button" onClick={() => change({ topics: values.topics.filter((_, k) => k !== i) })} aria-label={`"${t}" বাদ দিন`} className="flex size-8 shrink-0 cursor-pointer items-center justify-center">
                  <X className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2.5">
          <input
            id="new-topic"
            className="k-inp"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addTopic();
              }
            }}
            placeholder="নতুন বিষয় লিখুন"
          />
          <Btn onClick={addTopic} disabled={!topic.trim()}>
            যোগ করুন
          </Btn>
        </div>
      </div>

      <h3 className="k-h2 mb-1.5 mt-6">লেসন</h3>
      {lessons.length === 0 ? (
        <p className="k-sub">এই মডিউলে এখনো কোনো লেসন নেই।</p>
      ) : (
        <ol>
          {lessons.map((l, i) => (
            <li key={l._id || i} className="flex items-center gap-3.5 border-t border-line-2 py-3">
              <span className="min-w-0 flex-1 font-semibold">
                {bn(l.lessonNo || i + 1)}. {l.title}
              </span>
              {l.isFreePreview && <Chip tone="g">ফ্রি প্রিভিউ</Chip>}
              {l.duration && <span className="k-sub shrink-0">{l.duration}</span>}
            </li>
          ))}
        </ol>
      )}
      <p className="k-hint">মডিউল বা লেসন যোগ করা ও মোছা অ্যাডমিন প্যানেল থেকে হয়।</p>

      <FlashMessage flash={flash} onClose={clear} className="mt-4" />
      <div className="mt-5 flex justify-end border-t border-line pt-[1.125rem]">
        <Btn v="p" type="submit" disabled={isSaving || !dirty}>
          {isSaving ? "সংরক্ষণ হচ্ছে…" : "মডিউল সংরক্ষণ করুন"}
        </Btn>
      </div>
    </form>
  );
}

export default function CurriculumClient({ initialCourses = [], initialCourseId = "TOT-MEN", now, loadError = null }) {
  const [courses, setCourses] = useState(initialCourses);
  const [courseId, setCourseId] = useState(initialCourses.some((c) => c.courseId === initialCourseId) ? initialCourseId : initialCourses[0]?.courseId || "");
  const [picked, setPicked] = useState(null); // moduleNo; null = the next class
  const [editorOpen, setEditorOpen] = useState(false); // phones show the list or the editor
  const [dirty, setDirty] = useState(false);
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const course = courses.find((c) => c.courseId === courseId) || null;
  // courseHorizon leaves cancelled classes out; the editor must still show them.
  const { next } = courseHorizon(course, now);
  const modules = courseHorizon(course && { ...course, curriculum: (course.curriculum || []).map((m) => (m.sessionStatus === "cancelled" ? { ...m, sessionStatus: "" } : m)) }, now).sessions.map((s) => ({
    ...s,
    module: course.curriculum.find((m) => m.moduleNo === s.module.moduleNo) || s.module,
  }));
  const active = modules.find((s) => s.module.moduleNo === picked) || modules.find((s) => s.module.moduleNo === next?.module.moduleNo) || modules[0] || null;
  const lessonCount = modules.reduce((n, s) => n + (s.module.lessons || []).length, 0);

  const replaceCourse = (updated) => {
    if (updated?.courseId) setCourses((list) => list.map((c) => (c.courseId === updated.courseId ? { ...c, ...updated } : c)));
  };
  const leaveOk = async () => !dirty || (await confirm("এই মডিউলের পরিবর্তন এখনো সংরক্ষণ করা হয়নি।", { tone: "warning", title: "সংরক্ষণ না করে চলে যাবেন?", confirmLabel: "হ্যাঁ, বাদ দিন" }));

  const openModule = async (no) => {
    if (no !== active?.module.moduleNo) {
      if (!(await leaveOk())) return;
      setDirty(false);
      setPicked(no);
    }
    setEditorOpen(true);
    window.scrollTo({ top: 0 });
  };
  const changeCourse = async (id) => {
    if (!(await leaveOk())) return;
    setDirty(false);
    setPicked(null);
    setEditorOpen(false);
    setCourseId(id);
  };

  return (
    <div>
      {confirmDialog}
      <PageHeader
        title="কারিকুলাম"
        sub={course ? `${bn(modules.length)}টি মডিউল, ${bn(lessonCount)}টি লেসন` : null}
        actions={
          courses.length > 1 && (
            <select value={courseId} onChange={(e) => changeCourse(e.target.value)} className="k-inp sm:!w-56" aria-label="ব্যাচ">
              {courses.map((c) => (
                <option key={c.courseId} value={c.courseId}>
                  {courseShort(c)}
                </option>
              ))}
            </select>
          )
        }
      />
      <ErrorBanner message={loadError} />

      {!course ? (
        !loadError && (
          <div className="k-card">
            <Empty icon={BookOpen} title="চালু কোনো কোর্স নেই">
              অ্যাডমিন কোর্স চালু করলে এখানে দেখাবে।
            </Empty>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[300px_minmax(0,1fr)] xl:grid-cols-[320px_minmax(0,1fr)]">
          <div className={editorOpen ? "max-lg:hidden" : ""}>
            <ul className="space-y-2.5" aria-label="মডিউল">
              {modules.map((s) => {
                const on = s === active;
                return (
                  <li key={s.key}>
                    <button
                      type="button"
                      onClick={() => openModule(s.module.moduleNo)}
                      aria-current={on || undefined}
                      className={`k-card flex w-full cursor-pointer items-start gap-3.5 px-4 py-3.5 text-left ${on ? "lg:!border-brand lg:ring-1 lg:ring-brand" : "hover:border-field"}`}
                    >
                      <span className={`w-5 shrink-0 text-[1.375rem] font-bold leading-tight ${s.state === "held" ? "text-sun-ink" : on ? "text-brand" : "text-ink-3"}`}>{bn(s.module.moduleNo)}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold leading-snug">{s.module.title}</span>
                        <span className="k-meta">
                          {s.when
                            ? s.state === "held"
                              ? `${dayMonth(s.when.at)}, শেষ হয়েছে`
                              : [relDay(s.when.at, now), clockRange(s.when)].filter(Boolean).join(", ")
                            : s.dateText || "তারিখ ঠিক হয়নি"}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <section className="k-card k-pad mt-5">
              <h2 className="k-h3 mb-3">পুরো ব্যাচের লিংক</h2>
              <CourseSettingsForm key={course.courseId} course={course} fields={["meetLink", "whatsappLink"]} onSaved={replaceCourse} submitLabel="লিংক সংরক্ষণ করুন" />
            </section>
          </div>

          <div className={editorOpen ? "" : "max-lg:hidden"}>
            {active ? (
              <ModuleEditor
                key={`${course.courseId}:${active.module.moduleNo}`}
                courseId={course.courseId}
                session={active}
                now={now}
                onDirty={setDirty}
                onBack={() => setEditorOpen(false)}
                onSaved={(updated) => {
                  setPicked(active.module.moduleNo); // stay here even when the new date changes which class is next
                  replaceCourse(updated);
                  showToast(`মডিউল ${bn(active.module.moduleNo)} সংরক্ষণ হয়েছে।`);
                }}
              />
            ) : (
              <div className="k-card">
                <Empty icon={BookOpen} title="এই কোর্সে এখনো কোনো মডিউল নেই">
                  অ্যাডমিন মডিউল যোগ করলে এখানে তারিখ ও ট্রেইনার ঠিক করতে পারবেন।
                </Empty>
              </div>
            )}
          </div>
        </div>
      )}
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
