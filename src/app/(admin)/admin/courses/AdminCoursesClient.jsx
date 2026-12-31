'use client';

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArchiveRestore,
  BookOpen,
  CalendarDays,
  CircleAlert,
  CircleCheck,
  Copy,
  Download,
  Eye,
  EyeOff,
  FilePen,
  FileText,
  Globe,
  Layers,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  RotateCcw,
  Trash2,
  Users,
  X,
} from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import Modal from "@/components/panel/Modal";
import MoreMenu from "@/components/panel/MoreMenu";
import FormField from "@/components/panel/FormField";
import { Bar, Btn, Chip, Empty, Field, SearchBox, Tabs, bn, taka } from "@/components/kit";
import { toBn } from "@/app/(tot)/_shared/format";
import { displaySessionDate, parseSchedule } from "@/app/(tot)/_shared/schedule";
import { clock, dateTime, dayMonth, sessionName } from "@/lib/horizon";
import { useAdminAccess } from "../../AdminAccessContext";
import { WOMEN_TOT_CURRICULUM, MEN_TOT_CURRICULUM } from "@/constant/course-defaults";
import { courseState } from "@/lib/course-state";
import EnrolmentManager from "../../_shared/EnrolmentManager";
import { AdminToast, DbErrorBanner, callApi, useConfirm, useToast } from "../../_shared/admin-ui";

/** Fields edited on the course card. Curriculum/resources are saved separately so a stale card can never overwrite them. */
// Official batch codes that trainee checkout and enrolment rely on (see the server route).
const OFFICIAL_COURSE_IDS = ["TOT-MEN", "TOT-WOMEN-014"];

const CARD_FIELDS = [
  "name",
  "tag",
  "track",
  "summary",
  "fee",
  "regularFee",
  "orientationDate",
  "orientationTime",
  "routine",
  "duration",
  "meetLink",
  "whatsappLink",
  "instructor",
  "maxSeats",
  "status",
];
const NUMERIC_FIELDS = ["fee", "regularFee", "maxSeats"];
const STATUSES = ["Active & Enrolling", "Upcoming", "Closed"];
const STATUS_LABEL = { "Active & Enrolling": "ভর্তি চলছে", Upcoming: "শিগগির শুরু", Closed: "ভর্তি বন্ধ" };

const keyOf = (c) => c?._id || c?.courseId;

/**
 * "2026-08-23" (date picker) → "23 August 2026, Sunday" — the text format the course
 * schedule and the public pages already read. Empty for an empty picker.
 */
function formatSessionDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  if (!m) return "";
  const date = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const month = date.toLocaleDateString("en-US", { month: "long", timeZone: "UTC" });
  const weekday = date.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" });
  return `${m[3]} ${month} ${m[1]}, ${weekday}`;
}

/**
 * "20:00" (+ optional "21:00") → "8:00 PM - 9:00 PM" — the text format the schedule and
 * the public pages already read. Empty when no start time is picked.
 */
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

const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** "23 August 2026, Sunday" → "2026-08-23" so the date picker can show a saved date. */
function isoFromSessionDate(text) {
  const m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(text || "");
  if (!m) return "";
  const mi = MONTH_NAMES.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
  if (mi < 0) return "";
  return `${m[3]}-${String(mi + 1).padStart(2, "0")}-${String(m[1]).padStart(2, "0")}`;
}

/** "8:00 PM - 9:00 PM" → { start: "20:00", end: "21:00" } for the time pickers. */
function timesFromSessionTime(text) {
  const to24 = (part) => {
    const m = /(\d{1,2})[:.](\d{2})\s*(AM|PM)/i.exec(part || "");
    if (!m) return "";
    let h = Number(m[1]) % 12;
    if (/pm/i.test(m[3])) h += 12;
    return `${String(h).padStart(2, "0")}:${m[2]}`;
  };
  const parts = String(text || "").split(/\s*-\s*/);
  return { start: to24(parts[0]), end: parts[1] ? to24(parts[1]) : "" };
}

const emptyModule = (n) => ({
  moduleNo: n,
  sessionIso: "",
  sessionStart: "",
  sessionEnd: "",
  sessionBadge: `SESSION ${String(n).padStart(2, "0")}`,
  title: "",
  subtitle: "",
  description: "",
  trainerName: "",
  trainerRole: "",
  sessionDate: "",
  sessionTime: "",
  duration: "১ ঘণ্টা",
  liveDate: "",
  meetLink: "",
  recordingUrl: "",
  sessionStatus: "",
});

const EMPTY_RESOURCE = {
  title: "",
  category: "কুরআন শিক্ষা ও তাজবীদ",
  format: "PDF",
  size: "",
  desc: "",
  fileUrl: "",
  isDownloadable: true,
};

const EMPTY_COURSE = {
  courseId: "",
  name: "",
  tag: "",
  track: "men",
  fee: 1000,
  regularFee: 2500,
  orientationDate: "",
  orientationTime: "",
  routine: "",
  duration: "১ মাস (৪টি প্রফেশনাল সেশন)",
  meetLink: "",
  whatsappLink: "",
  instructor: "",
  maxSeats: 60,
  status: "Active & Enrolling",
  publishState: "draft",
};

/** Publishing lifecycle (src/lib/course-state.js): what each state means for visitors and trainees. */
const STATE_META = {
  published: { label: "ওয়েবসাইটে চালু", tone: "g", icon: Globe, hint: "ওয়েবসাইটে দেখা যাচ্ছে, নতুন ভর্তি নেওয়া যাচ্ছে।" },
  draft: { label: "ড্রাফট", tone: "a", icon: FilePen, hint: "শুধু অ্যাডমিন দেখছেন।" },
  unpublished: { label: "ওয়েবসাইটে বন্ধ", tone: "", icon: EyeOff, hint: "নতুন ভর্তি বন্ধ। যাঁরা ভর্তি আছেন তাঁদের ক্লাস চলছে।" },
  archived: { label: "আর্কাইভ", tone: "", icon: Archive, hint: "শেষ হওয়া ব্যাচ, ইতিহাস হিসেবে রাখা আছে।" },
};
const FILTER_TABS = [
  { id: "all", label: "সব" },
  { id: "published", label: "প্রকাশিত" },
  { id: "draft", label: "ড্রাফট" },
  { id: "unpublished", label: "বন্ধ" },
  { id: "archived", label: "আর্কাইভ" },
];
const EMPTY_TAB_TEXT = {
  all: "এখনো কোনো কোর্স নেই",
  published: "এখন কোনো কোর্স ওয়েবসাইটে চালু নেই",
  draft: "কোনো ড্রাফট নেই",
  unpublished: "কোনো কোর্স বন্ধ করা নেই",
  archived: "আর্কাইভে কিছু নেই",
};

/** State changes offered in the "…" menu. A draft move needs a course with no enrolments. */
function stateActions(state, enrolled) {
  const archive = { to: "archived", label: "আর্কাইভ করুন", icon: Archive };
  const toDraft = { to: "draft", label: "ড্রাফটে নিন", icon: FilePen };
  switch (state) {
    case "draft":
      return [{ to: "published", label: "প্রকাশ করুন", icon: Rocket }, archive];
    case "published":
      return [{ to: "unpublished", label: "ওয়েবসাইট থেকে সরান", icon: EyeOff }, archive, ...(enrolled === 0 ? [toDraft] : [])];
    case "unpublished":
      return [{ to: "published", label: "আবার প্রকাশ করুন", icon: Globe }, archive, ...(enrolled === 0 ? [toDraft] : [])];
    default:
      return [{ to: "unpublished", label: "আর্কাইভ থেকে ফেরান", icon: ArchiveRestore }];
  }
}

/** Is the batch ready to teach? One line per thing a class needs. */
function readiness(batch) {
  const modules = batch.curriculum || [];
  const undated = modules.filter((m) => !parseSchedule(m.sessionDate || m.liveDate, m.sessionTime)).length;
  const noTrainer = modules.filter((m) => !m.trainerName).length;
  const files = batch.resources?.length || 0;
  const missingLinks = batch.meetLink ? 0 : modules.filter((m) => !m.meetLink).length;
  return [
    modules.length
      ? { ok: true, text: `${bn(modules.length)}টি মডিউল সাজানো` }
      : { text: "কোনো মডিউল নেই", action: "যোগ করুন", to: "curriculum" },
    modules.length > 0 &&
      (undated === 0 && noTrainer === 0
        ? { ok: true, text: "তারিখ ও ট্রেইনার ঠিক আছে" }
        : { text: undated ? `${bn(undated)}টি ক্লাসের তারিখ নেই` : `${bn(noTrainer)}টি ক্লাসে ট্রেইনার নেই`, action: "ঠিক করুন", to: "curriculum" }),
    batch.meetLink || (modules.length > 0 && missingLinks === 0)
      ? { ok: true, text: "মিট লিংক আছে" }
      : { text: "মিট লিংক নেই", action: "যোগ করুন", to: "meetLink" },
    batch.whatsappLink ? { ok: true, text: "WhatsApp গ্রুপ আছে" } : { text: "WhatsApp গ্রুপ নেই", action: "যোগ করুন", to: "whatsappLink" },
    files ? { ok: true, text: `${bn(files)}টি স্টাডি ফাইল` } : { text: "স্টাডি ফাইল নেই", action: "যোগ করুন", to: "resource" },
  ].filter(Boolean);
}

/** "20 September 2026, Sunday" → ২০ সেপ্টেম্বর; free text stays as typed (Bengali digits). */
const shortDate = (text) => {
  const w = parseSchedule(text, "");
  return w ? dayMonth(w.at) : toBn(text || "");
};

function confirmText(batch, to) {
  const enrolled = batch.enrolledCount || 0;
  const keep = enrolled > 0 ? `\n\nভর্তি থাকা ${enrolled} জন ট্রেইনি আগের মতোই ক্লাস ও স্টাডি ম্যাটেরিয়াল পাবেন।` : "";
  switch (to) {
    case "published":
      return `"${batch.name}" প্রকাশ করবেন?\n\nকোর্সটি ওয়েবসাইটে দেখা যাবে এবং নতুন ভর্তি নেওয়া যাবে।`;
    case "unpublished":
      return `"${batch.name}" ওয়েবসাইট থেকে সরাবেন?\n\nওয়েবসাইট থেকে সরে যাবে ও নতুন ভর্তি বন্ধ হবে।${keep}`;
    case "archived":
      return `"${batch.name}" আর্কাইভ করবেন?\n\nশেষ হওয়া ব্যাচ হিসেবে ইতিহাসে থাকবে; ওয়েবসাইটে দেখা যাবে না ও নতুন ভর্তি বন্ধ হবে। পরে আবার ফেরানো যাবে।${keep}`;
    case "draft":
      return `"${batch.name}" ড্রাফটে নেবেন?\n\nকোর্সটি ওয়েবসাইট থেকে সরে যাবে; শুধু অ্যাডমিন দেখতে পাবেন।`;
    default:
      return `"${batch.name}"-এর অবস্থা পরিবর্তন করবেন?`;
  }
}

export default function AdminCoursesClient({ initialBatches, loadError: initialLoadError, instructors = [] }) {
  const [batches, setBatches] = useState(initialBatches || []);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [saving, setSaving] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const { can, isSuper } = useAdminAccess();
  const router = useRouter();
  const mayCreate = can("courses", "create"); // new course, duplicate
  const mayUpdate = can("courses", "update"); // edit details, publish state, modules, lessons, study files
  // Deleting a course, module or study file is super-admin only (isSuper); the API enforces it too.
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  // Curriculum & Resource Modal state
  const [selectedCourseForCurriculum, setSelectedCourseForCurriculum] = useState(null);
  const [curriculumTab, setCurriculumTab] = useState("curriculum"); // "curriculum" | "resources"
  const [showAddModuleModal, setShowAddModuleModal] = useState(false);
  const [editingModuleIndex, setEditingModuleIndex] = useState(null); // null = adding a new module
  const [showAddResourceModal, setShowAddResourceModal] = useState(false);
  const [newModule, setNewModule] = useState(emptyModule(1));
  const [newResource, setNewResource] = useState(EMPTY_RESOURCE);
  const [newCourse, setNewCourse] = useState(EMPTY_COURSE);

  // Publishing lifecycle: filter tabs, search, in-flight state change, duplicate dialog
  const [stateFilter, setStateFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyKey, setBusyKey] = useState(null);
  const [highlightKey, setHighlightKey] = useState(null);
  const [dupSource, setDupSource] = useState(null);
  const [rosterFor, setRosterFor] = useState(null); // course whose trainee roster is open
  const [dupForm, setDupForm] = useState({ name: "", newCourseId: "" });

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/courses");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setBatches(data.courses || []);
    setLoadError(null);
    setSelectedCourseForCurriculum((prev) => (prev ? (data.courses || []).find((c) => keyOf(c) === keyOf(prev)) || null : prev));
    showToast("কোর্সের সর্বশেষ তথ্য লোড হয়েছে।");
  };

  /**
   * PUT only the given fields; on success the server's copy replaces local state
   * (so later saves never resend stale curriculum/resources).
   */
  const saveCourse = async (course, fields, successText) => {
    const body = { _id: course._id, courseId: course.courseId };
    for (const f of fields) if (course[f] !== undefined) body[f] = course[f];
    for (const f of NUMERIC_FIELDS) {
      if (body[f] !== undefined && (body[f] === "" || !Number.isFinite(Number(body[f])) || Number(body[f]) < 0)) {
        showToast("ফি ও আসন সংখ্যা অবশ্যই ০ বা তার বেশি একটি সংখ্যা হতে হবে।", "error");
        return null;
      }
    }

    setSaving(true);
    const { ok, data, message } = await callApi("/api/admin/courses", { method: "PUT", body });
    setSaving(false);
    if (!ok) {
      showToast(message, "error");
      return null;
    }
    const saved = data.course;
    setBatches((prev) => prev.map((b) => (keyOf(b) === keyOf(course) ? saved : b)));
    setSelectedCourseForCurriculum((prev) => (prev && keyOf(prev) === keyOf(course) ? saved : prev));
    showToast(successText || message || "কোর্স তথ্য সফলভাবে ডাটাবেজে আপডেট হয়েছে!");
    return saved;
  };

  const [editFocus, setEditFocus] = useState(null); // field to focus when the form opens from the checklist

  const startEdit = (batch, focus = null) => {
    setEditFocus(focus);
    setEditingId(keyOf(batch));
    setDraft({ ...batch, nextCourseId: batch.courseId });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
  };

  const setDraftField = (field, value) => setDraft((d) => ({ ...d, [field]: value }));

  const handleSaveCard = async () => {
    if (!draft) return;
    if (!String(draft.name || "").trim()) {
      showToast("কোর্সের নাম আবশ্যক।", "error");
      return;
    }
    const saved = await saveCourse(draft, [...CARD_FIELDS, "nextCourseId"]);
    if (saved) cancelEdit();
  };

  // Create new course in database (the server seeds the official curriculum for men/women tracks)
  const handleCreateCourse = async (e) => {
    e.preventDefault();
    setSaving(true);
    const { ok, data, message } = await callApi("/api/admin/courses", { method: "POST", body: newCourse });
    setSaving(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.course) {
      setBatches((prev) => [...prev, data.course]);
      setStateFilter("all");
      flashCard(keyOf(data.course));
    }
    showToast(message || "নতুন কোর্স সফলভাবে তৈরি হয়েছে!");
    setShowAddModal(false);
    setNewCourse(EMPTY_COURSE);
  };

  /** Briefly ring a card so a new/changed course is easy to spot. */
  const flashCard = (key) => {
    setHighlightKey(key);
    setTimeout(() => setHighlightKey((cur) => (cur === key ? null : cur)), 4000);
  };

  /** Publish / unpublish / archive / restore / move to draft — the server checks the rules. */
  const changeState = async (batch, to) => {
    if (!(await confirm(confirmText(batch, to), { tone: to === "published" ? "primary" : "warning", title: to === "unpublished" && courseState(batch) === "archived" ? "কোর্স আর্কাইভ থেকে ফেরাবেন?" : { published: "কোর্স প্রকাশ করবেন?", unpublished: "কোর্স ওয়েবসাইট থেকে সরাবেন?", archived: "কোর্স আর্কাইভ করবেন?", draft: "ড্রাফটে ফিরিয়ে নেবেন?" }[to] || "অবস্থা পরিবর্তন করবেন?" }))) return;
    setBusyKey(keyOf(batch));
    const { ok, data, message } = await callApi("/api/admin/courses", {
      method: "PATCH",
      body: { _id: batch._id, courseId: batch.courseId, publishState: to },
    });
    setBusyKey(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    const saved = data.course;
    setBatches((prev) => prev.map((b) => (keyOf(b) === keyOf(batch) ? saved : b)));
    setSelectedCourseForCurriculum((prev) => (prev && keyOf(prev) === keyOf(batch) ? saved : prev));
    // Follow the course to its new tab (unless the "all" tab still shows it).
    if (stateFilter !== "all" || to === "archived") setStateFilter(to);
    flashCard(keyOf(saved));
    showToast(message);
  };

  const openDuplicate = (batch) => {
    setDupSource(batch);
    setDupForm({ name: `${batch.name} (কপি)`, newCourseId: "" });
  };

  const handleDuplicate = async (e) => {
    e.preventDefault();
    if (!dupSource) return;
    setSaving(true);
    const { ok, data, message } = await callApi("/api/admin/courses/duplicate", {
      method: "POST",
      body: { _id: dupSource._id, courseId: dupSource.courseId, name: dupForm.name, newCourseId: dupForm.newCourseId },
    });
    setSaving(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setBatches((prev) => [...prev, data.course]);
    setDupSource(null);
    setStateFilter("draft");
    flashCard(keyOf(data.course));
    showToast(message);
  };

  const handleDeleteCourse = async (batch) => {
    if (!(await confirm(`আপনি কি নিশ্চিত যে "${batch.name}" কোর্সটি স্থায়ীভাবে মুছে ফেলতে চান?\n\nশেষ হওয়া ব্যাচ ইতিহাসে রাখতে চাইলে মুছে না ফেলে “আর্কাইভ” করুন।`, { tone: "danger", title: "কোর্স মুছে ফেলবেন?" }))) return;

    const query = batch._id ? `id=${encodeURIComponent(batch._id)}` : `courseId=${encodeURIComponent(batch.courseId)}`;
    const { ok, message } = await callApi(`/api/admin/courses?${query}`, { method: "DELETE" });
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setBatches((prev) => prev.filter((b) => keyOf(b) !== keyOf(batch)));
    setSelectedCourseForCurriculum((prev) => (prev && keyOf(prev) === keyOf(batch) ? null : prev));
    if (editingId === keyOf(batch)) cancelEdit();
    showToast(message || "কোর্স সফলভাবে মুছে ফেলা হয়েছে।");
  };

  // ---------------- Curriculum management (saved as { curriculum } only) ----------------
  const saveCurriculum = (curriculum, successText) =>
    saveCourse({ ...selectedCourseForCurriculum, curriculum }, ["curriculum"], successText);

  const saveResources = (resources, successText) =>
    saveCourse({ ...selectedCourseForCurriculum, resources }, ["resources"], successText);

  const openAddModule = () => {
    setEditingModuleIndex(null);
    setNewModule(emptyModule((selectedCourseForCurriculum?.curriculum?.length || 0) + 1));
    setShowAddModuleModal(true);
  };

  const openEditModule = (modIdx) => {
    const mod = (selectedCourseForCurriculum?.curriculum || [])[modIdx];
    if (!mod) return;
    const times = timesFromSessionTime(mod.sessionTime);
    setEditingModuleIndex(modIdx);
    setNewModule({
      ...emptyModule(mod.moduleNo || modIdx + 1),
      ...mod,
      sessionIso: isoFromSessionDate(mod.sessionDate),
      sessionStart: times.start,
      sessionEnd: times.end,
    });
    setShowAddModuleModal(true);
  };

  const handleSaveModule = async (e) => {
    e.preventDefault();
    if (!selectedCourseForCurriculum) return;
    const current = selectedCourseForCurriculum.curriculum || [];
    const existing = editingModuleIndex !== null ? current[editingModuleIndex] : null;
    const fields = {
      moduleNo: Number(newModule.moduleNo) || current.length + 1,
      sessionBadge: newModule.sessionBadge || `SESSION ${String(current.length + 1).padStart(2, "0")}`,
      title: newModule.title.trim(),
      subtitle: newModule.subtitle,
      description: newModule.description,
      trainerName: newModule.trainerName,
      trainerRole: newModule.trainerRole,
      sessionDate: newModule.sessionDate,
      sessionTime: newModule.sessionTime,
      duration: newModule.duration || "১ ঘণ্টা",
      liveDate:
        existing && newModule.sessionDate !== existing.sessionDate
          ? newModule.sessionDate
          : newModule.liveDate || newModule.sessionDate,
      meetLink: String(newModule.meetLink || "").trim(),
      recordingUrl: String(newModule.recordingUrl || "").trim(),
      sessionStatus: newModule.sessionStatus || "",
    };
    // Editing keeps the module's lessons and anything else not on the form.
    const moduleObj = existing ? { ...existing, ...fields } : { ...fields, topics: [], lessons: [] };
    const updated = existing ? current.map((m, i) => (i === editingModuleIndex ? moduleObj : m)) : [...current, moduleObj];

    const saved = await saveCurriculum(updated, existing ? "মডিউল আপডেট হয়েছে!" : "নতুন সেশন / মডিউল সংরক্ষিত হয়েছে!");
    if (saved) {
      setShowAddModuleModal(false);
      setEditingModuleIndex(null);
    }
  };

  const handleReloadOfficialCurriculum = async () => {
    if (!selectedCourseForCurriculum) return;
    const isMen = selectedCourseForCurriculum.track === "men" || selectedCourseForCurriculum.courseId === "TOT-MEN";
    const officialCurriculum = isMen ? MEN_TOT_CURRICULUM : WOMEN_TOT_CURRICULUM;

    if (
      !(await confirm(
        `"${selectedCourseForCurriculum.name}" কোর্সের বর্তমান কারিকুলাম মুছে অফিশিয়াল পোস্টার সেশন তথ্য (${isMen ? "পুরুষ" : "মহিলা"} ব্যাচ) দিয়ে প্রতিস্থাপন করবেন?`,
        { tone: "warning", title: "কারিকুলাম প্রতিস্থাপন করবেন?", confirmLabel: "হ্যাঁ, প্রতিস্থাপন করুন" }
      ))
    )
      return;

    await saveCurriculum(officialCurriculum, "পোস্টার অনুযায়ী অফিসিয়াল কারিকুলাম সফলভাবে রিলোড ও সেভ হয়েছে!");
  };

  const handleDeleteModule = async (moduleIndex) => {
    if (!selectedCourseForCurriculum) return;
    if (!(await confirm("আপনি কি এই মডিউলটি মুছে ফেলতে চান?", { tone: "danger", title: "মডিউল মুছে ফেলবেন?" }))) return;
    const updated = (selectedCourseForCurriculum.curriculum || []).filter((_, idx) => idx !== moduleIndex);
    await saveCurriculum(updated, "মডিউলটি মুছে ফেলা হয়েছে।");
  };

  const handleAddLessonToModule = async (moduleIndex) => {
    if (!selectedCourseForCurriculum) return;
    const lessonTitle = window.prompt("নতুন লেসন বা ক্লাসের নাম লিখুন:");
    if (!lessonTitle || !lessonTitle.trim()) return;

    const updated = (selectedCourseForCurriculum.curriculum || []).map((mod, idx) => {
      if (idx !== moduleIndex) return mod;
      const lessons = mod.lessons || [];
      return {
        ...mod,
        lessons: [...lessons, { lessonNo: lessons.length + 1, title: lessonTitle.trim(), duration: "৪৫ মিনিট", isFreePreview: false }],
      };
    });
    await saveCurriculum(updated, "নতুন লেসন যুক্ত হয়েছে।");
  };

  // ---------------- Resource management (saved as { resources } only) ----------------
  const handleAddResource = async (e) => {
    e.preventDefault();
    if (!selectedCourseForCurriculum) return;
    if (!/^https?:\/\//i.test(newResource.fileUrl.trim())) {
      showToast("ফাইলের লিংক অবশ্যই http:// বা https:// দিয়ে শুরু হতে হবে।", "error");
      return;
    }

    const resourceObj = {
      resourceId: `RES-${Date.now().toString(36).toUpperCase()}`,
      title: newResource.title.trim(),
      category: newResource.category,
      format: newResource.format,
      size: newResource.size,
      desc: newResource.desc,
      fileUrl: newResource.fileUrl.trim(),
      isDownloadable: newResource.isDownloadable,
    };

    const saved = await saveResources([...(selectedCourseForCurriculum.resources || []), resourceObj], "নতুন স্টাডি ফাইল যুক্ত হয়েছে!");
    if (saved) {
      setShowAddResourceModal(false);
      setNewResource(EMPTY_RESOURCE);
    }
  };

  const handleDeleteResource = async (resourceIndex) => {
    if (!selectedCourseForCurriculum) return;
    if (!(await confirm("আপনি কি এই স্টাডি ম্যাটেরিয়ালটি মুছে ফেলতে চান?", { tone: "danger", title: "স্টাডি ম্যাটেরিয়াল মুছে ফেলবেন?" }))) return;
    const updated = (selectedCourseForCurriculum.resources || []).filter((_, idx) => idx !== resourceIndex);
    await saveResources(updated, "স্টাডি ফাইলটি মুছে ফেলা হয়েছে।");
  };

  // Tab counts and the visible list ("all" hides archived courses; they have their own tab)
  const counts = { all: 0, published: 0, draft: 0, unpublished: 0, archived: 0 };
  for (const b of batches) {
    const s = courseState(b);
    counts[s] += 1;
    if (s !== "archived") counts.all += 1;
  }
  const q = search.trim().toLowerCase();
  const visibleBatches = batches.filter((b) => {
    const s = courseState(b);
    const inTab = stateFilter === "all" ? s !== "archived" : s === stateFilter;
    const inSearch = !q || [b.name, b.courseId, b.tag, b.instructor].some((v) => String(v || "").toLowerCase().includes(q));
    return inTab && inSearch;
  });

  return (
    <div>
      {confirmDialog}
      {rosterFor && (
        <EnrolmentManager
          mode="course"
          subject={rosterFor}
          closedReason={
            courseState(rosterFor) === "draft"
              ? "ড্রাফট কোর্সে ভর্তি করা যায় না — আগে কোর্সটি প্রকাশ করুন।"
              : courseState(rosterFor) === "archived"
              ? "আর্কাইভড কোর্সে নতুন ভর্তি করা যায় না — আগে কোর্সটি আর্কাইভ থেকে ফেরান।"
              : ""
          }
          onClose={() => setRosterFor(null)}
          onChanged={(count) =>
            setBatches((prev) => prev.map((b) => (keyOf(b) === keyOf(rosterFor) && b.enrolledCount !== count ? { ...b, enrolledCount: count } : b)))
          }
          showToast={showToast}
          confirm={confirm}
        />
      )}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="কোর্স"
        sub={counts.published ? `${bn(counts.published)}টি ব্যাচ ওয়েবসাইটে চালু` : "এখন কোনো ব্যাচ ওয়েবসাইটে চালু নেই"}
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading || saving} aria-label="কোর্স আবার লোড করুন" title="কোর্স আবার লোড করুন" className="ic max-sm:!flex-none" />
            {mayCreate && (
              <Btn v="p" icon={Plus} onClick={() => setShowAddModal(true)}>
                নতুন কোর্স
              </Btn>
            )}
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <Tabs label="কোর্সের অবস্থা" value={stateFilter} onChange={setStateFilter} items={FILTER_TABS.map((t) => ({ ...t, count: counts[t.id] }))} />
      {(batches.length > 3 || search) && <SearchBox value={search} onChange={setSearch} placeholder="নাম, আইডি বা ট্রেইনার" className="mt-4 max-w-md" />}

      <div className="mt-5 space-y-5">
        {visibleBatches.length === 0 && (
          <div className="k-card">
            <Empty
              icon={BookOpen}
              title={q ? "এই নামে কোনো কোর্স নেই" : EMPTY_TAB_TEXT[stateFilter]}
              action={q ? <Btn onClick={() => setSearch("")}>খোঁজা মুছুন</Btn> : null}
            />
          </div>
        )}
        {visibleBatches.map((batch) => {
          const key = keyOf(batch);
          const state = courseState(batch);
          const meta = STATE_META[state];
          const enrolled = batch.enrolledCount || 0;
          const seats = Number(batch.maxSeats) || 0;
          const working = busyKey === key || saving;
          const checks = readiness(batch);
          const trainers = new Set((batch.curriculum || []).map((m) => m.trainerName).filter(Boolean));
          const others = [...trainers].filter((t) => t !== batch.instructor).length;
          const openChecklist = (to) => {
            if (to === "curriculum" || to === "resource") {
              setSelectedCourseForCurriculum(batch);
              setCurriculumTab(to === "resource" ? "resources" : "curriculum");
              if (to === "resource") setShowAddResourceModal(true);
            } else startEdit(batch, to);
          };
          return (
            <article key={key} aria-busy={busyKey === key} className={`k-card overflow-hidden transition-shadow ${highlightKey === key ? "ring-2 ring-brand" : ""}`}>
              <div className="grid lg:grid-cols-[minmax(0,1fr)_340px]">
                <div className="p-5 sm:p-6">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <Chip tone={meta.tone} icon={meta.icon}>
                      {meta.label}
                    </Chip>
                    {state === "published" && batch.status && batch.status !== "Active & Enrolling" && <Chip tone="a">{STATUS_LABEL[batch.status] || batch.status}</Chip>}
                    <span className="k-meta">{batch.courseId}</span>
                  </div>
                  <h2 className="mt-2.5 text-[1.375rem] font-bold leading-snug">{batch.name}</h2>
                  <p className="k-sub">{toBn([batch.routine, batch.duration].filter(Boolean).join(", ")) || "রুটিন লেখা হয়নি"}</p>

                  <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:flex sm:flex-wrap sm:gap-x-10">
                    <div>
                      <dt className="k-meta">কোর্স ফি</dt>
                      <dd className="font-bold">{taka(batch.fee, batch.currency)}</dd>
                      {Number(batch.regularFee) > Number(batch.fee) && <dd className="k-meta">আগে {taka(batch.regularFee, batch.currency)}</dd>}
                    </div>
                    <div>
                      <dt className="k-meta">ওরিয়েন্টেশন</dt>
                      <dd className="font-bold">{shortDate(batch.orientationDate) || "ঠিক হয়নি"}</dd>
                      {batch.orientationTime && <dd className="k-meta">{toBn(batch.orientationTime)}</dd>}
                    </div>
                    <div className="col-span-2 min-w-0">
                      <dt className="k-meta">প্রধান ট্রেইনার</dt>
                      <dd className="font-bold">{batch.instructor || "ঠিক হয়নি"}</dd>
                      {others > 0 && <dd className="k-meta">সাথে আরও {bn(others)} জন</dd>}
                    </div>
                  </dl>

                  <div className="mt-5 max-w-xl">
                    <div className="mb-1.5 flex justify-between text-sm">
                      <b className="font-semibold">{bn(enrolled)} জন ভর্তি</b>
                      {seats > 0 && <span className="text-ink-2">{bn(seats)} আসনের মধ্যে</span>}
                    </div>
                    <Bar value={seats ? (enrolled / seats) * 100 : 0} />
                  </div>
                </div>

                <div className="border-t border-line-2 p-5 sm:p-6 lg:border-l lg:border-t-0">
                  <h3 className="k-h3 mb-2">ক্লাসের জন্য প্রস্তুত?</h3>
                  <ul>
                    {checks.map((c) => (
                      <li key={c.text} className="flex min-h-9 items-center gap-3 text-[0.9375rem]">
                        {c.ok ? <CircleCheck className="size-[18px] shrink-0 text-good" /> : <CircleAlert className="size-[18px] shrink-0 text-sun-ink" />}
                        <span className={`flex-1 ${c.ok ? "text-ink-2" : ""}`}>{c.text}</span>
                        {!c.ok && mayUpdate && (
                          <button type="button" onClick={() => openChecklist(c.to)} className="cursor-pointer text-sm font-semibold text-brand hover:underline">
                            {c.action}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 border-t border-line bg-sunk px-5 py-3.5 sm:px-6">
                {state === "draft" && mayUpdate ? (
                  <Btn v="p" size="sm" icon={Rocket} disabled={working} onClick={() => changeState(batch, "published")}>
                    প্রকাশ করুন
                  </Btn>
                ) : null}
                <Btn
                  v={state === "draft" ? undefined : "p"}
                  size="sm"
                  icon={Layers}
                  onClick={() => {
                    setSelectedCourseForCurriculum(batch);
                    setCurriculumTab("curriculum");
                  }}
                >
                  কারিকুলাম সাজান
                </Btn>
                {mayUpdate && (
                  <Btn size="sm" icon={Pencil} disabled={working} onClick={() => startEdit(batch)}>
                    তথ্য এডিট
                  </Btn>
                )}
                <Btn size="sm" icon={Users} onClick={() => setRosterFor(batch)}>
                  ভর্তি তালিকা
                </Btn>
                <span className="k-meta hidden min-w-0 flex-1 truncate text-right md:block" title={batch.stateChangedBy || undefined}>
                  {batch.stateChangedAt ? `${meta.label}, ${dateTime(batch.stateChangedAt, { time: false })} থেকে` : ""}
                </span>
                <MoreMenu
                  className="ml-auto md:ml-0"
                  label={`${batch.name}: আরও কাজ`}
                  items={[
                    can("classes") && { icon: CalendarDays, label: "ক্লাস শিডিউল দেখুন", onSelect: () => router.push("/admin/classes") },
                    mayCreate && { icon: Copy, label: "ডুপ্লিকেট করুন", disabled: working, onSelect: () => openDuplicate(batch) },
                    ...(mayUpdate ? stateActions(state, enrolled) : []).filter((x) => !(state === "draft" && x.to === "published")).map((x) => ({ icon: x.icon, label: x.label, disabled: working, onSelect: () => changeState(batch, x.to) })),
                    isSuper && { icon: Trash2, label: "কোর্স মুছে ফেলুন", danger: true, disabled: working, onSelect: () => handleDeleteCourse(batch) },
                  ]}
                />
              </div>
            </article>
          );
        })}
      </div>

      {/* Course details form */}
      {editingId && draft && (
        <Modal
          title="কোর্সের তথ্য"
          sub={draft.name}
          width="max-w-2xl"
          onClose={cancelEdit}
          footer={
            <>
              <Btn onClick={cancelEdit} disabled={saving}>
                বাতিল
              </Btn>
              <Btn v="p" onClick={handleSaveCard} disabled={saving}>
                {saving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
              </Btn>
            </>
          }
        >
          <form
            className="grid gap-4 sm:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveCard();
            }}
          >
            {[
              { f: "name", label: "কোর্সের নাম", required: true, span: "sm:col-span-6" },
              {
                f: "nextCourseId",
                label: "কোর্স আইডি",
                span: "sm:col-span-2",
                disabled: OFFICIAL_COURSE_IDS.includes(draft.courseId),
                hint: OFFICIAL_COURSE_IDS.includes(draft.courseId) ? "অফিশিয়াল ব্যাচের আইডি বদলানো যায় না।" : null,
                upper: true,
              },
              { f: "tag", label: "ট্যাগ", span: "sm:col-span-2" },
              { f: "track", label: "ব্যাচ", span: "sm:col-span-2", options: [["men", "পুরুষ"], ["women", "নারী"], ["general", "সাধারণ"]] },
              { f: "fee", label: "কোর্স ফি (টাকা)", type: "number", span: "sm:col-span-2" },
              { f: "regularFee", label: "আগের ফি (কাটা দাম)", type: "number", span: "sm:col-span-2" },
              { f: "maxSeats", label: "মোট আসন", type: "number", span: "sm:col-span-2" },
              { f: "orientationDate", label: "ওরিয়েন্টেশনের তারিখ", span: "sm:col-span-3" },
              { f: "orientationTime", label: "সময়", span: "sm:col-span-3" },
              { f: "routine", label: "ক্লাস রুটিন", span: "sm:col-span-3" },
              { f: "duration", label: "মেয়াদ", span: "sm:col-span-3" },
              { f: "instructor", label: "প্রধান ট্রেইনার", span: "sm:col-span-3" },
              { f: "status", label: "ভর্তির অবস্থা", span: "sm:col-span-3", options: STATUSES.map((x) => [x, STATUS_LABEL[x]]) },
              { f: "meetLink", label: "মিট লিংক", type: "url", placeholder: "https://meet.google.com/…", span: "sm:col-span-6" },
              { f: "whatsappLink", label: "WhatsApp গ্রুপ লিংক", type: "url", placeholder: "https://chat.whatsapp.com/…", span: "sm:col-span-6" },
            ].map(({ f, label, span, required, hint, options, type = "text", disabled, upper, placeholder }) => (
              <Field key={f} label={label} required={required} hint={hint} className={span}>
                {options ? (
                  <select value={draft[f] || options[0][0]} onChange={(e) => setDraftField(f, e.target.value)} className="k-inp">
                    {options.map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type={type}
                    min={type === "number" ? "0" : undefined}
                    disabled={disabled}
                    placeholder={placeholder}
                    autoFocus={editFocus === f}
                    value={draft[f] ?? ""}
                    onChange={(e) => setDraftField(f, upper ? e.target.value.toUpperCase() : e.target.value)}
                    className="k-inp"
                  />
                )}
              </Field>
            ))}
            <Field label="সংক্ষিপ্ত বিবরণ" className="sm:col-span-6">
              <textarea rows={3} value={draft.summary || ""} onChange={(e) => setDraftField("summary", e.target.value)} className="k-inp" />
            </Field>
            <button type="submit" className="hidden" />
          </form>
        </Modal>
      )}

      {/* Curriculum and study files of one course */}
      {selectedCourseForCurriculum && (
        <Modal title={selectedCourseForCurriculum.name} sub={saving ? "সংরক্ষণ হচ্ছে…" : `${selectedCourseForCurriculum.courseId}, যা বদলাবেন সাথে সাথে সংরক্ষণ হবে`} width="max-w-4xl" onClose={() => setSelectedCourseForCurriculum(null)}>
          <Tabs
            label="কারিকুলাম"
            value={curriculumTab}
            onChange={setCurriculumTab}
            items={[
              { id: "curriculum", label: "ক্লাস ও মডিউল", count: selectedCourseForCurriculum.curriculum?.length || 0 },
              { id: "resources", label: "স্টাডি ফাইল", count: selectedCourseForCurriculum.resources?.length || 0 },
            ]}
          />

          {curriculumTab === "curriculum" && (
            <>
              {mayUpdate && (
                <div className="my-4 flex flex-wrap justify-end gap-2.5">
                  <Btn size="sm" icon={RotateCcw} onClick={handleReloadOfficialCurriculum} disabled={saving}>
                    পোস্টারের কারিকুলাম ফেরান
                  </Btn>
                  <Btn v="p" size="sm" icon={Plus} onClick={openAddModule} disabled={saving}>
                    নতুন সেশন
                  </Btn>
                </div>
              )}
              {(selectedCourseForCurriculum.curriculum || []).length === 0 ? (
                <Empty icon={Layers} title="এখনো কোনো ক্লাস সাজানো হয়নি">
                  “নতুন সেশন” দিয়ে প্রথম ক্লাসটি যোগ করুন।
                </Empty>
              ) : (
                <ol className="space-y-3">
                  {selectedCourseForCurriculum.curriculum.map((mod, modIdx) => {
                    const when = parseSchedule(mod.sessionDate || mod.liveDate, mod.sessionTime);
                    return (
                      <li key={mod._id || modIdx} className="rounded-xl border border-line p-4 sm:p-5">
                        <div className="flex items-start gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm">
                              <b className="font-semibold text-brand">{sessionName(mod, modIdx, selectedCourseForCurriculum.curriculum.length)}</b>
                              <span className="ml-2.5 text-ink-2">
                                {when ? `${dayMonth(when.at)}${when.hasTime ? `, ${clock(when.at)}` : ""}` : displaySessionDate(mod) || "তারিখ ঠিক হয়নি"}
                                {mod.duration ? `, ${toBn(mod.duration)}` : ""}
                              </span>
                            </p>
                            <h3 className="mt-1 text-[1.0625rem] font-bold leading-snug">{mod.title}</h3>
                            {(mod.themeQuote || mod.description) && <p className="k-sub mt-1 line-clamp-3">{mod.themeQuote || mod.description}</p>}
                            {mod.trainerName && (
                              <p className="mt-2 text-sm">
                                <span className="text-ink-2">ট্রেইনার: </span>
                                <b className="font-semibold">{mod.trainerName}</b>
                                {mod.trainerRole && <span className="text-ink-2">, {mod.trainerRole}</span>}
                              </p>
                            )}
                          </div>
                          {mayUpdate && (
                            <div className="flex shrink-0 gap-2">
                              <Btn size="sm" icon={Pencil} className="ic" aria-label="ক্লাস এডিট করুন" title="ক্লাস এডিট করুন" disabled={saving} onClick={() => openEditModule(modIdx)} />
                              <MoreMenu
                                items={[
                                  { icon: Plus, label: "লেসন যোগ করুন", disabled: saving, onSelect: () => handleAddLessonToModule(modIdx) },
                                  isSuper && { icon: Trash2, label: "ক্লাস মুছে ফেলুন", danger: true, disabled: saving, onSelect: () => handleDeleteModule(modIdx) },
                                ]}
                              />
                            </div>
                          )}
                        </div>
                        {mod.topics?.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1.5">
                            {mod.topics.map((t, i) => (
                              <Chip key={i} className="!h-auto !whitespace-normal !py-1 !leading-snug">
                                {t}
                              </Chip>
                            ))}
                          </div>
                        )}
                        {mod.lessons?.length > 0 && (
                          <ol className="mt-3 border-t border-line-2 pt-2">
                            {mod.lessons.map((les, i) => (
                              <li key={i} className="flex items-baseline gap-3 py-1 text-sm">
                                <span className="w-5 shrink-0 text-right font-semibold text-ink-3">{bn(les.lessonNo || i + 1)}</span>
                                <span className="min-w-0 flex-1">{les.title}</span>
                                <span className="k-meta shrink-0">{toBn(les.duration || "৪৫ মিনিট")}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </li>
                    );
                  })}
                </ol>
              )}
            </>
          )}

          {curriculumTab === "resources" && (
            <>
              {mayUpdate && (
                <div className="my-4 flex justify-end">
                  <Btn v="p" size="sm" icon={Plus} onClick={() => setShowAddResourceModal(true)}>
                    নতুন স্টাডি ফাইল
                  </Btn>
                </div>
              )}
              {(selectedCourseForCurriculum.resources || []).length === 0 ? (
                <Empty icon={FileText} title="এখনো কোনো স্টাডি ফাইল নেই">
                  বই, শিট বা রুব্রিকের লিংক যোগ করলে ট্রেইনিরা “স্টাডি বই” পেজে পাবেন।
                </Empty>
              ) : (
                <ul className="divide-y divide-line-2">
                  {selectedCourseForCurriculum.resources.map((res, resIdx) => (
                    <li key={res._id || res.resourceId || resIdx} className="flex items-center gap-3.5 py-3">
                      <span className="flex h-11 w-9 shrink-0 items-center justify-center rounded-md bg-brand-soft text-[0.6875rem] font-bold text-brand">{res.format || "FILE"}</span>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold">{res.title}</div>
                        <div className="k-meta line-clamp-1">
                          {[res.category, toBn(res.size || ""), res.isDownloadable === false ? "শুধু দেখা যাবে" : "", res.fileUrl ? "" : "লিংক নেই"].filter(Boolean).join(", ")}
                        </div>
                      </div>
                      {res.fileUrl && <Btn size="sm" icon={res.isDownloadable === false ? Eye : Download} className="ic" href={res.fileUrl} external aria-label="ফাইল খুলুন" title="ফাইল খুলুন" />}
                      {isSuper && <Btn size="sm" icon={Trash2} className="ic" disabled={saving} onClick={() => handleDeleteResource(resIdx)} aria-label="ফাইল মুছে ফেলুন" title="ফাইল মুছে ফেলুন" />}
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Modal>
      )}

      {/* One class of the curriculum */}
      {showAddModuleModal && (
        <Modal
          title={editingModuleIndex !== null ? "ক্লাস এডিট করুন" : "নতুন ক্লাস"}
          sub={selectedCourseForCurriculum?.name}
          width="max-w-2xl"
          onClose={() => setShowAddModuleModal(false)}
          footer={
            <>
              <Btn onClick={() => setShowAddModuleModal(false)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="module-form" disabled={saving}>
                {saving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
              </Btn>
            </>
          }
        >
          <form id="module-form" onSubmit={handleSaveModule} className="grid gap-4 sm:grid-cols-6">
            <FormField label="সেশন" required className="sm:col-span-2" value={newModule.sessionBadge} onChange={(v) => setNewModule({ ...newModule, sessionBadge: v })} placeholder="SESSION 01" />
            <FormField label="কতক্ষণ" className="sm:col-span-4" value={newModule.duration} onChange={(v) => setNewModule({ ...newModule, duration: v })} placeholder="১ ঘণ্টা" />
            <FormField label="ক্লাসের বিষয়" required className="sm:col-span-6" value={newModule.title} onChange={(v) => setNewModule({ ...newModule, title: v })} placeholder="The Qur'anic Teacher: Purpose, Mindset & the Art of Inspiring" />
            <FormField
              label="তারিখ"
              type="date"
              className="sm:col-span-2"
              value={newModule.sessionIso}
              onChange={(v) => {
                const formatted = formatSessionDate(v);
                setNewModule({ ...newModule, sessionIso: v, sessionDate: formatted, liveDate: formatted });
              }}
              hint={newModule.sessionDate || null}
            />
            <FormField
              label="শুরু"
              type="time"
              className="sm:col-span-2"
              value={newModule.sessionStart}
              onChange={(v) => setNewModule({ ...newModule, sessionStart: v, sessionTime: formatSessionTime(v, newModule.sessionEnd) })}
              hint={newModule.sessionTime || null}
            />
            <FormField
              label="শেষ (না দিলেও চলবে)"
              type="time"
              className="sm:col-span-2"
              value={newModule.sessionEnd}
              onChange={(v) => setNewModule({ ...newModule, sessionEnd: v, sessionTime: formatSessionTime(newModule.sessionStart, v) })}
            />
            <FormField
              label="ট্রেইনার"
              className="sm:col-span-3"
              value={newModule.trainerName}
              onChange={(v) => {
                // Fill the role from the instructor's designation; still editable beside it.
                const picked = instructors.find((i) => i.fullName === v);
                setNewModule({ ...newModule, trainerName: v, trainerRole: picked?.designation || "" });
              }}
              options={[
                ["", "বেছে নিন"],
                ...instructors.map((i) => [i.fullName, i.designation ? `${i.fullName} (${i.designation})` : i.fullName]),
                ...(newModule.trainerName && !instructors.some((i) => i.fullName === newModule.trainerName) ? [[newModule.trainerName, `${newModule.trainerName} (তালিকায় নেই)`]] : []),
              ]}
              hint={instructors.length === 0 ? "কোনো সক্রিয় ইনস্ট্রাক্টর নেই। আগে ইনস্ট্রাক্টর যোগ করুন।" : null}
            />
            <FormField label="ট্রেইনারের পদবি" className="sm:col-span-3" value={newModule.trainerRole} onChange={(v) => setNewModule({ ...newModule, trainerRole: v })} placeholder="Senior Operation Executive" />
            <FormField label="এই ক্লাসের আলাদা মিট লিংক" type="url" className="sm:col-span-3" value={newModule.meetLink} onChange={(v) => setNewModule({ ...newModule, meetLink: v })} placeholder="https://meet.google.com/…" hint="খালি রাখলে কোর্সের লিংক ব্যবহার হবে।" />
            <FormField label="রেকর্ডিং লিংক" type="url" className="sm:col-span-3" value={newModule.recordingUrl} onChange={(v) => setNewModule({ ...newModule, recordingUrl: v })} placeholder="https://drive.google.com/…" />
          </form>
        </Modal>
      )}

      {/* New study file */}
      {showAddResourceModal && (
        <Modal
          title="নতুন স্টাডি ফাইল"
          sub={selectedCourseForCurriculum?.name}
          width="max-w-xl"
          onClose={() => setShowAddResourceModal(false)}
          footer={
            <>
              <Btn onClick={() => setShowAddResourceModal(false)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="resource-form" disabled={saving}>
                {saving ? "যোগ হচ্ছে…" : "ফাইল যোগ করুন"}
              </Btn>
            </>
          }
        >
          <form id="resource-form" onSubmit={handleAddResource} className="grid gap-4 sm:grid-cols-2">
            <FormField label="বই বা ফাইলের নাম" required className="sm:col-span-2" value={newResource.title} onChange={(v) => setNewResource({ ...newResource, title: v })} placeholder="তাজবীদ চার্ট ২০২৬" />
            <FormField label="ফাইলের লিংক" type="url" required className="sm:col-span-2" value={newResource.fileUrl} onChange={(v) => setNewResource({ ...newResource, fileUrl: v })} placeholder="https://drive.google.com/…" />
            <FormField
              label="বিষয়"
              value={newResource.category}
              onChange={(v) => setNewResource({ ...newResource, category: v })}
              options={["কুরআন শিক্ষা ও তাজবীদ", "টিচিং পেডাগজি", "লেসন প্ল্যান", "ডিজিটাল স্কিলস", "লার্নার সাইকোলজি", "সার্টিফিকেশন ও পরীক্ষা"].map((c) => [c, c])}
            />
            <FormField
              label="ফাইলের ধরন"
              value={newResource.format}
              onChange={(v) => setNewResource({ ...newResource, format: v })}
              options={[["PDF", "PDF"], ["DOCX", "Word (DOCX)"], ["SLIDES", "PowerPoint স্লাইড"], ["VIDEO", "ভিডিও"], ["DRIVE", "Google Drive ফোল্ডার"], ["ZIP", "ZIP"]]}
            />
            <FormField label="ফাইলের সাইজ" value={newResource.size} onChange={(v) => setNewResource({ ...newResource, size: v })} placeholder="4.2 MB" />
            <FormField
              label="ট্রেইনিরা কী করতে পারবেন"
              value={newResource.isDownloadable ? "yes" : "no"}
              onChange={(v) => setNewResource({ ...newResource, isDownloadable: v === "yes" })}
              options={[["yes", "দেখা ও ডাউনলোড"], ["no", "শুধু দেখা"]]}
            />
            <FormField label="ফাইলে কী আছে" rows={2} className="sm:col-span-2" value={newResource.desc} onChange={(v) => setNewResource({ ...newResource, desc: v })} />
          </form>
        </Modal>
      )}

      {/* New course */}
      {showAddModal && (
        <Modal
          title="নতুন কোর্স"
          sub="ড্রাফট রেখে কারিকুলাম, ফি ও লিংক ঠিক করুন, তারপর প্রকাশ করুন।"
          width="max-w-2xl"
          onClose={() => setShowAddModal(false)}
          footer={
            <>
              <Btn onClick={() => setShowAddModal(false)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="course-form" disabled={saving}>
                {saving ? "তৈরি হচ্ছে…" : newCourse.publishState === "published" ? "তৈরি করে প্রকাশ করুন" : "ড্রাফট তৈরি করুন"}
              </Btn>
            </>
          }
        >
          <form id="course-form" onSubmit={handleCreateCourse} className="grid gap-4 sm:grid-cols-6">
            {[
              { f: "name", label: "কোর্সের নাম", required: true, span: "sm:col-span-6", placeholder: "Training of Trainers (TOT) - Batch 015" },
              { f: "courseId", label: "কোর্স আইডি", span: "sm:col-span-2", placeholder: "TOT-BATCH-015" },
              { f: "track", label: "ব্যাচ", span: "sm:col-span-2", options: [["men", "পুরুষ"], ["women", "নারী"], ["general", "সাধারণ"]] },
              { f: "tag", label: "ট্যাগ", span: "sm:col-span-2", placeholder: "পুরুষ ব্যাচ" },
              { f: "fee", label: "কোর্স ফি (টাকা)", type: "number", required: true, span: "sm:col-span-2" },
              { f: "regularFee", label: "আগের ফি (কাটা দাম)", type: "number", span: "sm:col-span-2" },
              { f: "maxSeats", label: "মোট আসন", type: "number", span: "sm:col-span-2" },
              { f: "orientationDate", label: "ওরিয়েন্টেশনের তারিখ", span: "sm:col-span-3", placeholder: "২০ সেপ্টেম্বর ২০২৬" },
              { f: "orientationTime", label: "সময়", span: "sm:col-span-3", placeholder: "রাত ৮:০০ টা" },
              { f: "routine", label: "ক্লাস রুটিন", span: "sm:col-span-6", placeholder: "রবিবার, মঙ্গলবার ও বৃহস্পতিবার (রাত ৮:০০)" },
              { f: "instructor", label: "প্রধান ট্রেইনার", span: "sm:col-span-6" },
              { f: "meetLink", label: "মিট লিংক", type: "url", span: "sm:col-span-6", placeholder: "https://meet.google.com/…" },
              { f: "whatsappLink", label: "WhatsApp গ্রুপ লিংক", type: "url", span: "sm:col-span-6", placeholder: "https://chat.whatsapp.com/…" },
              { f: "publishState", label: "শুরুর অবস্থা", span: "sm:col-span-6", options: [["draft", "ড্রাফট: ওয়েবসাইটে এখন দেখাবে না"], ["published", "প্রকাশিত: এখনই দেখাবে ও ভর্তি নেবে"]] },
            ].map(({ f, span, ...field }) => (
              <FormField key={f} {...field} className={span} value={newCourse[f]} onChange={(v) => setNewCourse({ ...newCourse, [f]: field.type === "number" ? Number(v) : v })} />
            ))}
          </form>
        </Modal>
      )}

      {/* Duplicate */}
      {dupSource && (
        <Modal
          title="কোর্স ডুপ্লিকেট করুন"
          sub={`${dupSource.name} (${dupSource.courseId}) থেকে নতুন ব্যাচ`}
          onClose={() => setDupSource(null)}
          footer={
            <>
              <Btn onClick={() => setDupSource(null)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="dup-form" disabled={saving || !dupForm.name.trim()}>
                {saving ? "কপি হচ্ছে…" : "ড্রাফট কপি তৈরি করুন"}
              </Btn>
            </>
          }
        >
          <form id="dup-form" onSubmit={handleDuplicate} className="space-y-4">
            <FormField label="নতুন কোর্সের নাম" required value={dupForm.name} onChange={(v) => setDupForm({ ...dupForm, name: v })} />
            <FormField label="নতুন কোর্স আইডি" value={dupForm.newCourseId} onChange={(v) => setDupForm({ ...dupForm, newCourseId: v })} placeholder={`${dupSource.courseId}-COPY`} hint="খালি রাখলে নিজে থেকে বসবে।" />
            <dl className="space-y-3 rounded-xl bg-sunk p-4 text-sm">
              <div>
                <dt className="font-semibold">যা কপি হবে</dt>
                <dd className="text-ink-2">
                  বিবরণ, ফি, রুটিন, {bn(dupSource.curriculum?.length || 0)}টি ক্লাস ও {bn(dupSource.resources?.length || 0)}টি স্টাডি ফাইল
                </dd>
              </div>
              <div>
                <dt className="font-semibold">যা কপি হবে না</dt>
                <dd className="text-ink-2">ভর্তি হওয়া ট্রেইনি, মিট ও WhatsApp লিংক, ক্লাসের রেকর্ডিং</dd>
              </div>
            </dl>
          </form>
        </Modal>
      )}
    </div>
  );
}
