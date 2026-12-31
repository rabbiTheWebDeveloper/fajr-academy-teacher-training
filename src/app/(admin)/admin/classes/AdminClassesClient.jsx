'use client';

import { useMemo, useState } from "react";
import { CalendarDays, CalendarX2, CircleCheck, Clock, Film, Link2, MessageCircle, Pencil, Plus, Radio, RefreshCw, RotateCcw, Trash2, Video } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import Modal from "@/components/panel/Modal";
import MoreMenu from "@/components/panel/MoreMenu";
import FormField from "@/components/panel/FormField";
import { LinkForm, Timeline, TimelineMonth, TimelineRow } from "@/components/panel/Timeline";
import { Btn, Chip, Empty, SearchBox, Tabs, bn } from "@/components/kit";
import { batchShort, courseShort } from "@/lib/batch";
import { clockRange, monthYear, relDay, sessionName } from "@/lib/horizon";
import { displaySessionDate, parseSchedule, sessionState } from "@/app/(tot)/_shared/schedule";
import { toBn, usableLink } from "@/app/(tot)/_shared/format";
import { useAdminAccess } from "../../AdminAccessContext";
import { AdminToast, DbErrorBanner, callApi, useConfirm, useToast } from "../../_shared/admin-ui";

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function formatSessionDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return "";
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const month = date.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const weekday = date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return `${m[3]} ${month} ${m[1]}, ${weekday}`;
}

function isoFromSessionDate(text) {
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text || "");
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(text || "");
  if (!m) return "";
  const mi = MONTH_NAMES.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  if (mi < 0) return "";
  return `${m[3]}-${String(mi + 1).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
}

function formatSessionTime(start, end) {
  const one = (hhmm) => {
    const m = /^(\d{2}):(\d{2})$/.exec(hhmm || "");
    if (!m) return "";
    const h24 = Number(m[1]);
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${m[2]} ${h24 >= 12 ? "PM" : "AM"}`;
  };
  const from = one(start);
  if (!from) return "";
  const to = one(end);
  return to ? `${from} - ${to}` : from;
}

function timesFromSessionTime(text) {
  const to24 = (part) => {
    const m = /(\d{1,2})[:.](\d{2})\s*(AM|PM)/i.exec(part || "");
    if (!m) return "";
    let h = Number(m[1]) % 12;
    if (/pm/i.test(m[3])) h += 12;
    return `${String(h).padStart(2, "0")}:${m[2]}`;
  };
  const parts = String(text || "").split(/\s*[-–—]\s*/);
  return { start: to24(parts[0]), end: parts[1] ? to24(parts[1]) : "" };
}

const STATUS_OPTIONS = [
  ["", "তারিখ অনুযায়ী নিজে থেকে"],
  ["scheduled", "নির্ধারিত"],
  ["live", "এখন চলছে"],
  ["completed", "শেষ হয়েছে"],
  ["postponed", "স্থগিত"],
  ["cancelled", "বাতিল"],
];

const TABS = [
  { id: "all", label: "সব" },
  { id: "ahead", label: "সামনে" },
  { id: "held", label: "শেষ হয়েছে" },
  { id: "off", label: "স্থগিত" },
];
const EMPTY_TEXT = { all: "এখনো কোনো ক্লাস নেই", ahead: "সামনে কোনো ক্লাস নেই", held: "এখনো কোনো ক্লাস শেষ হয়নি", off: "কোনো ক্লাস স্থগিত বা বাতিল নেই" };
const tabOf = (state) => (state === "held" ? "held" : state === "postponed" || state === "cancelled" ? "off" : "ahead");

const emptyForm = (courseId = "", nextNo = 1) => ({
  mode: "create",
  classId: "",
  targetModuleNo: null,
  courseId,
  moduleNo: nextNo,
  sessionBadge: `SESSION ${String(nextNo).padStart(2, "0")}`,
  title: "",
  subtitle: "",
  description: "",
  trainerName: "",
  trainerRole: "",
  sessionIso: "",
  sessionDate: "",
  sessionStart: "",
  sessionEnd: "",
  sessionTime: "",
  duration: "১ ঘণ্টা",
  meetLink: "",
  recordingUrl: "",
  sessionStatus: "",
  topicsText: "",
});

export default function AdminClassesClient({
  now,
  initialCourses = [],
  initialClasses = [],
  instructors = [],
  loadError: initialLoadError = null,
}) {
  const { can, isSuper } = useAdminAccess();
  const mayCreate = can("classes", "create");
  const mayUpdate = can("classes", "update");
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [courses, setCourses] = useState(initialCourses);
  const [classes, setClasses] = useState(initialClasses);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);

  const [courseFilter, setCourseFilter] = useState("all");
  const [tab, setTab] = useState("all");
  const [linkFor, setLinkFor] = useState(null); // { id, field } — the class whose link box is open
  const [search, setSearch] = useState("");

  // Add / Edit class modal
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Course-level logistics editor
  const [editingLogistics, setEditingLogistics] = useState(null);
  const [savingLogistics, setSavingLogistics] = useState(false);

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/classes");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setCourses(data.courses || []);
    setClasses(data.classes || []);
    setLoadError(null);
    showToast("সর্বশেষ ক্লাস শিডিউল লোড হয়েছে।");
  };

  // Every class of every batch on one line, by date. Undated classes go last.
  const rows = useMemo(() => {
    const per = {};
    return classes
      .map((item) => {
        const when = parseSchedule(item.sessionDate || item.liveDate, item.sessionTime);
        const index = (per[item.courseId] = (per[item.courseId] ?? -1) + 1);
        const total = classes.filter((c) => c.courseId === item.courseId).length;
        return { item, when, name: sessionName(item, index, total), state: sessionState(when, now, item.sessionStatus) };
      })
      .sort((a, b) => (a.when?.at ?? Infinity) - (b.when?.at ?? Infinity) || a.item.moduleNo - b.item.moduleNo);
  }, [classes, now]);

  const q = search.trim().toLowerCase();
  const matching = rows.filter(
    ({ item, name }) =>
      (courseFilter === "all" || item.courseId === courseFilter) &&
      (!q || [item.title, item.subtitle, name, item.sessionBadge, item.trainerName, item.courseName, item.courseId, displaySessionDate(item)].some((v) => String(v || "").toLowerCase().includes(q)))
  );
  const counts = { all: matching.length, ahead: 0, held: 0, off: 0 };
  for (const r of matching) counts[tabOf(r.state)] += 1;
  const visible = matching.filter((r) => tab === "all" || tabOf(r.state) === tab);
  // The one class to act on: running now, otherwise the first one ahead.
  const nextRow = rows.find((r) => r.state === "live") || rows.find((r) => r.state === "upcoming");

  const dated = rows.filter((r) => r.when);
  const span = dated.length ? [...new Set([monthYear(dated[0].when.at), monthYear(dated[dated.length - 1].when.at)])].join(" – ") : "";

  /** Saves only the pasted link; the rest of the class stays as it is. */
  const saveLink = async (item, field, url) => {
    const { ok, data, message } = await callApi("/api/admin/classes", {
      method: "PATCH",
      body: { courseId: item.courseId, classId: item._id, targetModuleNo: item.moduleNo, [field]: url },
    });
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.classItem) setClasses((prev) => prev.map((c) => (c.id === item.id ? data.classItem : c)));
    setLinkFor(null);
    showToast(field === "meetLink" ? "মিট লিংক সংরক্ষণ হয়েছে। ট্রেইনিরা এখন ক্লাস পেজে পাবেন।" : "রেকর্ডিং যোগ হয়েছে।");
  };

  const openLogistics = (course) =>
    setEditingLogistics({
      courseId: course.courseId,
      meetLink: course.meetLink || "",
      whatsappLink: course.whatsappLink || "",
      routine: course.routine || "",
      orientationDate: course.orientationDate || "",
      orientationTime: course.orientationTime || "",
    });

  const nextModuleNoFor = (cid) => {
    const matching = classes.filter((c) => c.courseId === cid);
    return matching.reduce((max, c) => Math.max(max, Number(c.moduleNo) || 0), 0) + 1;
  };

  const openCreateModal = () => {
    const cid = courseFilter !== "all" ? courseFilter : courses[0]?.courseId || "";
    setForm(emptyForm(cid, nextModuleNoFor(cid)));
  };

  const openEditModal = (item) => {
    const times = timesFromSessionTime(item.sessionTime);
    setForm({
      mode: "edit",
      classId: item._id || "",
      targetModuleNo: item.moduleNo,
      courseId: item.courseId,
      moduleNo: item.moduleNo,
      sessionBadge: item.sessionBadge || "",
      title: item.title || "",
      subtitle: item.subtitle || "",
      description: item.description || "",
      trainerName: item.trainerName || "",
      trainerRole: item.trainerRole || "",
      sessionIso: isoFromSessionDate(item.sessionDate || item.liveDate),
      sessionDate: item.sessionDate || item.liveDate || "",
      sessionStart: times.start,
      sessionEnd: times.end,
      sessionTime: item.sessionTime || "",
      duration: item.duration || "১ ঘণ্টা",
      meetLink: item.meetLink || "",
      recordingUrl: item.recordingUrl || "",
      sessionStatus: item.sessionStatus || "",
      topicsText: (item.topics || []).join(", "),
    });
  };

  const handleSaveClass = async (e) => {
    e.preventDefault();
    if (!form) return;
    if (!form.courseId) {
      showToast("কোর্স নির্বাচন করুন।", "error");
      return;
    }
    if (!form.title.trim()) {
      showToast("ক্লাসের শিরোনাম আবশ্যক।", "error");
      return;
    }

    const payload = {
      courseId: form.courseId,
      moduleNo: Number(form.moduleNo) || 1,
      sessionBadge: form.sessionBadge.trim(),
      title: form.title.trim(),
      subtitle: form.subtitle.trim(),
      description: form.description.trim(),
      trainerName: form.trainerName.trim(),
      trainerRole: form.trainerRole.trim(),
      sessionDate: form.sessionDate.trim(),
      liveDate: form.sessionDate.trim(),
      sessionTime: form.sessionTime.trim(),
      duration: form.duration.trim() || "১ ঘণ্টা",
      meetLink: form.meetLink.trim(),
      recordingUrl: form.recordingUrl.trim(),
      sessionStatus: form.sessionStatus,
      topics: form.topicsText
        .split(/\r?\n|,/)
        .map((t) => t.trim())
        .filter(Boolean),
    };

    setSaving(true);
    const isEdit = form.mode === "edit";
    const { ok, data, message } = await callApi("/api/admin/classes", {
      method: isEdit ? "PATCH" : "POST",
      body: isEdit
        ? { ...payload, classId: form.classId, targetModuleNo: form.targetModuleNo }
        : payload,
    });
    setSaving(false);

    if (!ok) {
      showToast(message, "error");
      return;
    }

    if (data.classItem) {
      if (isEdit) {
        setClasses((prev) =>
          prev
            .map((c) =>
              c.courseId === form.courseId &&
              ((form.classId && c._id === form.classId) || c.moduleNo === form.targetModuleNo)
                ? data.classItem
                : c
            )
            .sort((a, b) => a.courseId.localeCompare(b.courseId) || a.moduleNo - b.moduleNo)
        );
      } else {
        setClasses((prev) =>
          [...prev, data.classItem].sort((a, b) => a.courseId.localeCompare(b.courseId) || a.moduleNo - b.moduleNo)
        );
      }
    }
    if (data.course) {
      setCourses((prev) => prev.map((c) => (c.courseId === data.course.courseId ? data.course : c)));
    }
    setForm(null);
    showToast(message || (isEdit ? "ক্লাস শিডিউল আপডেট হয়েছে!" : "নতুন ক্লাস শিডিউল যুক্ত হয়েছে!"));
  };

  const handleQuickStatus = async (item, nextStatus) => {
    setBusyId(item.id);
    const { ok, data, message } = await callApi("/api/admin/classes", {
      method: "PATCH",
      body: {
        courseId: item.courseId,
        classId: item._id,
        targetModuleNo: item.moduleNo,
        sessionStatus: nextStatus,
      },
    });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.classItem) {
      setClasses((prev) => prev.map((c) => (c.id === item.id ? data.classItem : c)));
    }
    showToast("ক্লাসের অবস্থা আপডেট হয়েছে।");
  };

  const handleDeleteClass = async (item) => {
    if (
      !(await confirm(
        `"${item.title}" (${item.courseId}) ক্লাস সেশনটি স্থায়ীভাবে মুছে ফেলতে চান?`,
        { tone: "danger", title: "ক্লাস সেশন মুছে ফেলবেন?" }
      ))
    ) {
      return;
    }
    setBusyId(item.id);
    const qs = new URLSearchParams({ courseId: item.courseId });
    if (item._id) qs.set("classId", item._id);
    else qs.set("moduleNo", String(item.moduleNo));

    const { ok, data, message } = await callApi(`/api/admin/classes?${qs.toString()}`, { method: "DELETE" });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setClasses((prev) => prev.filter((c) => c.id !== item.id));
    if (data.course) {
      setCourses((prev) => prev.map((c) => (c.courseId === data.course.courseId ? data.course : c)));
    }
    showToast(message || "ক্লাস সেশন মুছে ফেলা হয়েছে।");
  };

  const handleSaveLogistics = async (e) => {
    e.preventDefault();
    if (!editingLogistics) return;
    setSavingLogistics(true);
    const { ok, data, message } = await callApi("/api/admin/classes", {
      method: "PATCH",
      body: {
        scope: "course",
        courseId: editingLogistics.courseId,
        meetLink: editingLogistics.meetLink,
        whatsappLink: editingLogistics.whatsappLink,
        routine: editingLogistics.routine,
        orientationDate: editingLogistics.orientationDate,
        orientationTime: editingLogistics.orientationTime,
      },
    });
    setSavingLogistics(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.course) {
      setCourses((prev) => prev.map((c) => (c.courseId === data.course.courseId ? data.course : c)));
    }
    if (Array.isArray(data.classes)) {
      setClasses((prev) => {
        const others = prev.filter((c) => c.courseId !== editingLogistics.courseId);
        return [...others, ...data.classes].sort((a, b) => a.courseId.localeCompare(b.courseId) || a.moduleNo - b.moduleNo);
      });
    }
    setEditingLogistics(null);
    showToast(message || "ব্যাচের ক্লাস লিংক ও রুটিন আপডেট হয়েছে!");
  };

  return (
    <div>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="ক্লাস শিডিউল"
        sub={[span, `${bn(classes.length)}টি ক্লাস`].filter(Boolean).join(", ")}
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="শিডিউল আবার লোড করুন" title="শিডিউল আবার লোড করুন" className="ic max-sm:!flex-none" />
            {mayUpdate && courses.length > 0 && (
              <MoreMenu items={courses.map((c) => ({ icon: MessageCircle, label: courseShort(c), onSelect: () => openLogistics(c) }))}>
                <button type="button" className="k-btn">
                  <Link2 /> ব্যাচের লিংক
                </button>
              </MoreMenu>
            )}
            {mayCreate && (
              <Btn v="p" icon={Plus} onClick={openCreateModal}>
                নতুন ক্লাস
              </Btn>
            )}
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <div className="mb-5 flex flex-wrap items-end gap-x-4 gap-y-3">
        <Tabs label="ক্লাসের অবস্থা" value={tab} onChange={setTab} items={TABS.map((t) => ({ ...t, count: counts[t.id] }))} className="min-w-0 flex-1 basis-80" />
        <div className="flex w-full gap-2.5 lg:w-auto">
          <select aria-label="ব্যাচ" value={courseFilter} onChange={(e) => setCourseFilter(e.target.value)} className="k-inp !w-36 shrink-0">
            <option value="all">সব ব্যাচ</option>
            {courses.map((c) => (
              <option key={c.courseId} value={c.courseId}>
                {courseShort(c)}
              </option>
            ))}
          </select>
          <SearchBox value={search} onChange={setSearch} placeholder="ক্লাস বা ট্রেইনার" className="min-w-0 flex-1 lg:w-60" />
        </div>
      </div>

      {visible.length === 0 ? (
        <div className="k-card">
          <Empty
            icon={CalendarDays}
            title={q ? "এই নামে কোনো ক্লাস নেই" : EMPTY_TEXT[tab]}
            action={q ? <Btn onClick={() => setSearch("")}>খোঁজা মুছুন</Btn> : tab === "all" && mayCreate ? <Btn v="p" icon={Plus} onClick={openCreateModal}>প্রথম ক্লাস যোগ করুন</Btn> : null}
          />
        </div>
      ) : (
        <Timeline>
          {visible.flatMap((row, i) => {
            const { item, when, name, state } = row;
            const prev = visible[i - 1];
            const month = when ? monthYear(when.at) : "";
            const newMonth = i === 0 || month !== (prev.when ? monthYear(prev.when.at) : "");
            const held = state === "held";
            const current = row === nextRow;
            const off = state === "postponed" || state === "cancelled";
            const hasLink = Boolean(usableLink(item.effectiveMeetLink));
            const hasRecording = Boolean(usableLink(item.recordingUrl));
            const working = busyId === item.id;
            const openField = linkFor?.id === item.id ? linkFor.field : current && !hasLink && mayUpdate ? "meetLink" : null;
            const day = when ? relDay(when.at, now) : "";
            return [
              newMonth && <TimelineMonth key={`m-${item.id}`} at={when?.at} />,
              <TimelineRow key={item.id} at={when?.at} now={now} held={held} current={current}>
                <div className="flex flex-wrap items-start gap-x-3 gap-y-2.5" aria-busy={working}>
                  <div className="min-w-0 flex-[1_1_16rem]">
                    <p className="text-sm">
                      <b className={`font-semibold ${/WOMEN/.test(item.courseId) || item.courseTrack === "women" ? "text-sun-ink" : "text-brand"}`}>{["TOT-MEN", "TOT-WOMEN-014"].includes(item.courseId) ? batchShort(item.courseId) : item.courseName}</b>
                      <span className="ml-2.5 text-ink-2">{clockRange(when) || toBn(item.sessionTime) || "সময় ঠিক হয়নি"}</span>
                    </p>
                    <h3 className={`text-[1.0625rem] font-bold leading-snug ${state === "cancelled" ? "text-ink-2 line-through" : ""}`}>{item.title}</h3>
                    <p className="k-meta">{[name, item.trainerName || "ট্রেইনার ঠিক হয়নি"].join(", ")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {state === "live" ? (
                      <Chip tone="r" icon={Radio}>এখন চলছে</Chip>
                    ) : off ? (
                      <Chip tone="a">{state === "postponed" ? "স্থগিত" : "বাতিল"}</Chip>
                    ) : held ? (
                      <Chip>শেষ হয়েছে</Chip>
                    ) : current && (day === "আজ" || day === "আগামীকাল") ? (
                      <Chip tone="b" icon={Clock}>{day}</Chip>
                    ) : (
                      <Chip>{when ? "নির্ধারিত" : "তারিখ নেই"}</Chip>
                    )}
                    {held && hasRecording && <Chip tone="g" icon={Film}>রেকর্ডিং আছে</Chip>}
                    {!held && !off && (hasLink ? <Chip tone="g" icon={Video}>লিংক আছে</Chip> : !current && <Chip tone="a">লিংক নেই</Chip>)}
                    {mayUpdate && <Btn size="sm" icon={Pencil} className="ic" onClick={() => openEditModal(item)} aria-label={`${item.title}: এডিট করুন`} title="এডিট করুন" />}
                    <MoreMenu
                      label={`${item.title}: আরও কাজ`}
                      items={[
                        hasLink && { icon: Video, label: "মিট লিংক খুলুন", href: item.effectiveMeetLink },
                        hasRecording && { icon: Film, label: "রেকর্ডিং দেখুন", href: item.recordingUrl },
                        mayUpdate && { icon: Link2, label: item.meetLink ? "মিট লিংক বদলান" : "আলাদা মিট লিংক দিন", onSelect: () => setLinkFor({ id: item.id, field: "meetLink" }) },
                        mayUpdate && { icon: Film, label: hasRecording ? "রেকর্ডিং বদলান" : "রেকর্ডিং যোগ করুন", onSelect: () => setLinkFor({ id: item.id, field: "recordingUrl" }) },
                        mayUpdate && item.sessionStatus !== "live" && !held && { icon: Radio, label: "এখন চলছে দেখান", disabled: working, onSelect: () => handleQuickStatus(item, "live") },
                        mayUpdate && !held && { icon: CircleCheck, label: "শেষ হয়েছে দেখান", disabled: working, onSelect: () => handleQuickStatus(item, "completed") },
                        mayUpdate && !off && !held && { icon: CalendarX2, label: "স্থগিত করুন", disabled: working, onSelect: () => handleQuickStatus(item, "postponed") },
                        mayUpdate && item.sessionStatus && { icon: RotateCcw, label: "তারিখ অনুযায়ী দেখান", disabled: working, onSelect: () => handleQuickStatus(item, "") },
                        isSuper && { icon: Trash2, label: "ক্লাস মুছে ফেলুন", danger: true, disabled: working, onSelect: () => handleDeleteClass(item) },
                      ]}
                    />
                  </div>
                </div>

                {openField && (
                  <div className="mt-4">
                    <LinkForm
                      key={openField}
                      icon={openField === "meetLink" ? Video : Film}
                      label={openField === "meetLink" ? "Google Meet বা Zoom লিংক" : "রেকর্ডিং লিংক"}
                      placeholder={openField === "meetLink" ? "Google Meet বা Zoom লিংক দিন" : "রেকর্ডিং লিংক দিন"}
                      initial={openField === "meetLink" ? item.meetLink : item.recordingUrl}
                      hint={openField === "meetLink" ? "লিংক দিলেই এই ব্যাচের ট্রেইনিদের ক্লাস পেজে বাটন চালু হবে।" : "ট্রেইনিরা ক্লাস পেজ থেকে দেখতে পারবেন।"}
                      onSave={(url) => saveLink(item, openField, url)}
                      onCancel={linkFor?.id === item.id ? () => setLinkFor(null) : null}
                    />
                  </div>
                )}
                {held && !hasRecording && !openField && mayUpdate && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-line-2 pt-3">
                    <span className="k-meta">রেকর্ডিং এখনো যোগ হয়নি</span>
                    <Btn size="sm" icon={Film} onClick={() => setLinkFor({ id: item.id, field: "recordingUrl" })}>
                      রেকর্ডিং যোগ করুন
                    </Btn>
                  </div>
                )}
              </TimelineRow>,
            ];
          })}
        </Timeline>
      )}

      {/* Links and routine shared by every class of a batch */}
      {editingLogistics && (
        <Modal
          title="ব্যাচের লিংক ও রুটিন"
          sub={courseShort(courses.find((c) => c.courseId === editingLogistics.courseId))}
          width="max-w-xl"
          onClose={() => setEditingLogistics(null)}
          footer={
            <>
              <Btn onClick={() => setEditingLogistics(null)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="logistics-form" disabled={savingLogistics}>
                {savingLogistics ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
              </Btn>
            </>
          }
        >
          <form id="logistics-form" onSubmit={handleSaveLogistics} className="grid gap-4 sm:grid-cols-2">
            {[
              { f: "meetLink", label: "Google Meet বা Zoom লিংক", type: "url", placeholder: "https://meet.google.com/…", className: "sm:col-span-2", hint: "যে ক্লাসের আলাদা লিংক নেই, সেগুলোতে এটি ব্যবহার হবে।" },
              { f: "whatsappLink", label: "WhatsApp গ্রুপ লিংক", type: "url", placeholder: "https://chat.whatsapp.com/…", className: "sm:col-span-2" },
              { f: "routine", label: "ক্লাস রুটিন", className: "sm:col-span-2" },
              { f: "orientationDate", label: "ওরিয়েন্টেশনের তারিখ" },
              { f: "orientationTime", label: "ওরিয়েন্টেশনের সময়" },
            ].map(({ f, ...field }) => (
              <FormField key={f} {...field} value={editingLogistics[f]} onChange={(v) => setEditingLogistics({ ...editingLogistics, [f]: v })} />
            ))}
          </form>
        </Modal>
      )}

      {/* New / edit class */}
      {form && (
        <Modal
          title={form.mode === "edit" ? "ক্লাস এডিট করুন" : "নতুন ক্লাস"}
          sub={form.mode === "edit" ? courseShort(courses.find((c) => c.courseId === form.courseId)) : null}
          width="max-w-2xl"
          onClose={() => setForm(null)}
          footer={
            <>
              <Btn onClick={() => setForm(null)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="class-form" disabled={saving}>
                {saving ? "সংরক্ষণ হচ্ছে…" : form.mode === "edit" ? "সংরক্ষণ করুন" : "ক্লাস যোগ করুন"}
              </Btn>
            </>
          }
        >
          <form id="class-form" onSubmit={handleSaveClass} className="grid gap-4 sm:grid-cols-6">
            {form.mode === "create" && (
              <FormField
                label="ব্যাচ"
                required
                className="sm:col-span-6"
                value={form.courseId}
                onChange={(cid) => {
                  const n = nextModuleNoFor(cid);
                  setForm({ ...form, courseId: cid, moduleNo: n, sessionBadge: `SESSION ${String(n).padStart(2, "0")}` });
                }}
                options={[["", "বেছে নিন"], ...courses.map((c) => [c.courseId, `${c.name} (${c.courseId})`])]}
              />
            )}
            <FormField label="ক্লাসের বিষয়" required className="sm:col-span-6" value={form.title} onChange={(v) => setForm({ ...form, title: v })} />
            <FormField
              label="তারিখ"
              type="date"
              className="sm:col-span-2"
              value={form.sessionIso}
              onChange={(v) => setForm({ ...form, sessionIso: v, sessionDate: formatSessionDate(v) })}
              hint={form.sessionDate || null}
            />
            <FormField label="শুরু" type="time" className="sm:col-span-2" value={form.sessionStart} onChange={(v) => setForm({ ...form, sessionStart: v, sessionTime: formatSessionTime(v, form.sessionEnd) })} hint={form.sessionTime || null} />
            <FormField label="শেষ" type="time" className="sm:col-span-2" value={form.sessionEnd} onChange={(v) => setForm({ ...form, sessionEnd: v, sessionTime: formatSessionTime(form.sessionStart, v) })} />
            <FormField
              label="ট্রেইনার"
              className="sm:col-span-3"
              value={form.trainerName}
              onChange={(v) => setForm({ ...form, trainerName: v, trainerRole: instructors.find((i) => i.fullName === v)?.designation || form.trainerRole })}
              options={[
                ["", "বেছে নিন"],
                ...instructors.map((i) => [i.fullName, i.fullName]),
                ...(form.trainerName && !instructors.some((i) => i.fullName === form.trainerName) ? [[form.trainerName, form.trainerName]] : []),
              ]}
            />
            <FormField label="ট্রেইনারের পদবি" className="sm:col-span-3" value={form.trainerRole} onChange={(v) => setForm({ ...form, trainerRole: v })} />
            <FormField label="সেশন নম্বর" type="number" min="1" required className="sm:col-span-2" value={form.moduleNo} onChange={(v) => setForm({ ...form, moduleNo: v })} />
            <FormField label="সেশনের নাম" className="sm:col-span-2" value={form.sessionBadge} onChange={(v) => setForm({ ...form, sessionBadge: v })} />
            <FormField label="কতক্ষণ" className="sm:col-span-2" value={form.duration} onChange={(v) => setForm({ ...form, duration: v })} />
            <FormField label="মিট লিংক" type="url" placeholder="https://meet.google.com/…" className="sm:col-span-3" value={form.meetLink} onChange={(v) => setForm({ ...form, meetLink: v })} hint="খালি রাখলে ব্যাচের লিংক ব্যবহার হবে।" />
            <FormField label="রেকর্ডিং লিংক" type="url" placeholder="https://drive.google.com/…" className="sm:col-span-3" value={form.recordingUrl} onChange={(v) => setForm({ ...form, recordingUrl: v })} />
            <FormField label="ক্লাসের অবস্থা" className="sm:col-span-6" value={form.sessionStatus} onChange={(v) => setForm({ ...form, sessionStatus: v })} options={STATUS_OPTIONS} />
            <FormField label="যা শেখানো হবে" rows={2} className="sm:col-span-6" value={form.topicsText} onChange={(v) => setForm({ ...form, topicsText: v })} hint="প্রতিটি বিষয় কমা বা নতুন লাইন দিয়ে আলাদা করুন।" />
            <FormField label="বিবরণ" rows={2} className="sm:col-span-6" value={form.description} onChange={(v) => setForm({ ...form, description: v })} />
          </form>
        </Modal>
      )}
    </div>
  );
}
