'use client';

/**
 * Enrolment manager (Admin → /api/admin/participants).
 *   mode="trainee": one trainee's courses — enrol into a course, change status, edit details, remove.
 *   mode="course":  one course's roster   — add a trainee by e-mail, change status, edit details, remove.
 * The page owns the toast and the confirm dialog and passes them in, so every message and
 * question looks the same as the rest of the page.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { Award, BookOpen, ChevronDown, ChevronUp, Loader2, Trash2, UserPlus, Users } from "lucide-react";
import Modal from "@/components/panel/Modal";
import FormField from "@/components/panel/FormField";
import { Bar, Btn, Chip, Empty, Note, SearchBox, bn, taka } from "@/components/kit";
import { dateTime } from "@/lib/horizon";
import { useAdminAccess } from "../AdminAccessContext";
import { callApi } from "./admin-ui";
import { COURSE_STATE_LABEL, courseState } from "@/lib/course-state";
import { TRAINEE_PAYMENT_CHIP } from "@/lib/batch";

export const ENROLMENT_STATUS = {
  active: { label: "কোর্স চলছে" },
  enrolled: { label: "ভর্তি হয়েছেন" },
  pending: { label: "অপেক্ষায়" },
  completed: { label: "শেষ করেছেন" },
  dropped: { label: "ছেড়ে দিয়েছেন" },
};
const STATUS_OPTIONS = Object.entries(ENROLMENT_STATUS).map(([value, s]) => [value, s.label]);

const DETAIL_FIELDS = ["progress", "attendanceCount", "evaluationScore", "grade", "certificateIssued", "certificateUrl", "notes"];

function detailsOf(row) {
  return {
    progress: String(row.progress ?? 0),
    attendanceCount: String(row.attendanceCount ?? 0),
    evaluationScore: String(row.evaluationScore ?? 0),
    grade: row.grade || "",
    certificateIssued: Boolean(row.certificateIssued),
    certificateUrl: row.certificateUrl || "",
    notes: row.notes || "",
  };
}

export default function EnrolmentManager({ mode, subject, courses = [], closedReason = "", onClose, onChanged, showToast, confirm }) {
  // Used from both the trainee and the course screens, so either module's permission counts.
  const { can, isSuper } = useAdminAccess();
  const mayEnrol = can(["tots", "courses"], "create");
  const mayChange = can(["tots", "courses"], "update");
  // Removing someone from a course is a delete — super-admin only (isSuper); the API enforces it too.
  const isTrainee = mode === "trainee";

  const [rows, setRows] = useState(null); // null while loading
  const [loadError, setLoadError] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [busyId, setBusyId] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [details, setDetails] = useState({});
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [adding, setAdding] = useState(false);
  const [addOpen, setAddOpen] = useState(null); // null = automatic (open only when there are no enrolments yet)
  const [form, setForm] = useState({ courseId: "", userEmail: "", status: "active", paymentStatus: "free", paidAmount: "", notes: "" });
  const changedRef = useRef(onChanged);
  useEffect(() => {
    changedRef.current = onChanged;
  });

  const query = isTrainee ? `userId=${encodeURIComponent(subject._id)}` : `courseId=${encodeURIComponent(subject.courseId)}`;

  // Fetch inside the effect (with a cancel guard); bumping `retryKey` re-runs it for the retry button.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { ok, data, message } = await callApi(`/api/admin/participants?${query}`);
      if (cancelled) return;
      if (!ok) {
        setLoadError(message);
        setRows([]);
        return;
      }
      setLoadError("");
      setRows(data.participants || []);
    })();
    return () => {
      cancelled = true;
    };
  }, [query, retryKey]);

  const retry = () => {
    setRows(null);
    setRetryKey((k) => k + 1);
  };

  // Tell the page the new head-count whenever the list changes (after the first load).
  useEffect(() => {
    if (rows) changedRef.current?.(rows.length);
  }, [rows]);

  const replaceRow = (next) => setRows((prev) => (prev || []).map((r) => (r._id === next._id ? { ...r, ...next } : r)));

  const patchRow = async (row, body, successText) => {
    setBusyId(row._id);
    const { ok, data, message } = await callApi("/api/admin/participants", { method: "PATCH", body: { participantId: row._id, ...body } });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return false;
    }
    if (data.participant) replaceRow(data.participant);
    showToast(successText || message);
    return true;
  };

  const changeStatus = async (row, status) => {
    if (status === row.status) return;
    if (status === "dropped" || status === "completed") {
      const yes = await confirm(
        status === "dropped"
          ? `"${rowOwner(row)}"-কে "${rowCourse(row)}" ছেড়ে দিয়েছেন বলে লিখে রাখবেন?`
          : `"${rowOwner(row)}"-এর "${rowCourse(row)}" কোর্সটি শেষ হয়েছে বলে লিখে রাখবেন?`,
        { tone: status === "dropped" ? "warning" : "primary", title: status === "dropped" ? "কোর্স ছেড়ে দিয়েছেন?" : "কোর্স সম্পন্ন করবেন?" }
      );
      if (!yes) return;
    }
    await patchRow(row, { status }, `অবস্থা: ${ENROLMENT_STATUS[status]?.label || status}`);
  };

  const saveDetails = async (row) => {
    const draft = details[row._id] || detailsOf(row);
    const original = detailsOf(row);
    const body = {};
    for (const k of DETAIL_FIELDS) if (draft[k] !== original[k]) body[k] = draft[k];
    if (!Object.keys(body).length) {
      showToast("কোনো পরিবর্তন করা হয়নি।");
      return;
    }
    await patchRow(row, body, "এনরোলমেন্টের তথ্য সংরক্ষিত হয়েছে।");
  };

  const removeRow = async (row) => {
    const paid = row.paymentStatus === "paid";
    const yes = await confirm(
      `"${rowOwner(row)}"-কে "${rowCourse(row)}" থেকে সরাবেন?\n\nএনরোলমেন্ট রেকর্ডটি মুছে যাবে এবং একটি আসন খালি হবে। পেমেন্ট রেকর্ড অক্ষত থাকবে।${
        paid ? "\n\nএটি একটি পরিশোধিত এনরোলমেন্ট — সরালে ট্রেইনি কোর্সটি আর দেখতে পারবেন না, কিন্তু টাকা ফেরত যাবে না। ফেরত দিতে চাইলে পেমেন্ট পেজ ব্যবহার করুন।" : ""
      }`,
      { tone: "danger", title: "কোর্স থেকে সরাবেন?", confirmLabel: "হ্যাঁ, সরিয়ে দিন" }
    );
    if (!yes) return;
    setBusyId(row._id);
    const { ok, message } = await callApi(`/api/admin/participants?id=${encodeURIComponent(row._id)}`, { method: "DELETE" });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setRows((prev) => (prev || []).filter((r) => r._id !== row._id));
    showToast(message);
  };

  const handleAdd = async (e) => {
    e.preventDefault();
    const body = {
      courseId: isTrainee ? form.courseId : subject.courseId,
      status: form.status,
      paymentStatus: form.paymentStatus,
      paidAmount: form.paymentStatus === "paid" ? Number(form.paidAmount) || 0 : 0,
      notes: form.notes,
      ...(isTrainee ? { userId: subject._id } : { userEmail: form.userEmail.trim() }),
    };
    setAdding(true);
    const { ok, data, message } = await callApi("/api/admin/participants", { method: "POST", body });
    setAdding(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setRows((prev) => {
      const list = prev || [];
      return list.some((r) => r._id === data.participant._id) ? list.map((r) => (r._id === data.participant._id ? data.participant : r)) : [data.participant, ...list];
    });
    setForm((f) => ({ ...f, courseId: "", userEmail: "", notes: "", paidAmount: "" }));
    setAddOpen(false); // collapse so the new row is what the admin sees
    showToast(message);
  };

  const rowOwner = (r) => r.userName || r.user?.fullName || r.userEmail || "ট্রেইনি";
  const rowCourse = (r) => r.course?.name || r.courseName || r.courseId;

  const enrolledIds = useMemo(() => new Set((rows || []).map((r) => r.courseId)), [rows]);
  const available = useMemo(() => courses.filter((c) => !enrolledIds.has(c.courseId)), [courses, enrolledIds]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (rows || []).filter((r) => {
      if (statusFilter !== "all" && r.status !== statusFilter) return false;
      if (!q) return true;
      return [r.userName, r.userEmail, r.phone, r.courseName, r.courseId].some((v) => String(v || "").toLowerCase().includes(q));
    });
  }, [rows, search, statusFilter]);

  const formOpen = addOpen ?? (rows !== null && rows.length === 0);
  const needsAmount = form.paymentStatus === "paid";

  return (
    <Modal
      title={isTrainee ? "কোর্স ও সনদ" : "ভর্তি তালিকা"}
      sub={isTrainee ? subject.fullName : `${subject.name}${rows ? `, ${bn(rows.length)} জন` : ""}`}
      width="max-w-3xl"
      onClose={onClose}
    >
      <div className="space-y-4">
        {loadError && (
          <Note tone="r" role="alert" title={loadError}>
            <button type="button" onClick={retry} className="cursor-pointer font-semibold underline">
              আবার চেষ্টা করুন
            </button>
          </Note>
        )}

        {/* Not offered for draft / archived courses */}
        {!mayEnrol ? null : closedReason ? (
          <Note tone="a">{closedReason}</Note>
        ) : !formOpen ? (
          <Btn icon={UserPlus} onClick={() => setAddOpen(true)}>
            {isTrainee ? "আরেকটি কোর্সে ভর্তি করুন" : "ট্রেইনি যোগ করুন"}
          </Btn>
        ) : isTrainee && available.length === 0 && rows ? (
          <Note>এই ট্রেইনি চালু থাকা সব কোর্সেই ভর্তি আছেন।</Note>
        ) : (
          <form onSubmit={handleAdd} className="rounded-xl bg-sunk p-4 sm:p-5">
            <h3 className="k-h3 mb-3">{isTrainee ? "কোর্সে ভর্তি করুন" : "ট্রেইনি যোগ করুন"}</h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {isTrainee ? (
                <FormField
                  label="কোর্স"
                  required
                  className="sm:col-span-2"
                  value={form.courseId}
                  onChange={(v) => setForm({ ...form, courseId: v })}
                  options={[
                    ["", "বেছে নিন"],
                    ...available.map((c) => {
                      const st = courseState(c);
                      const full = c.maxSeats && (c.enrolledCount || 0) >= c.maxSeats;
                      return [
                        c.courseId,
                        [`${c.name} (${c.courseId})`, st !== "published" && COURSE_STATE_LABEL[st], c.maxSeats && `${bn(c.enrolledCount || 0)}/${bn(c.maxSeats)} আসন${full ? ", পূর্ণ" : ""}`].filter(Boolean).join(", "),
                      ];
                    }),
                  ]}
                />
              ) : (
                <FormField label="ট্রেইনির ইমেইল" type="email" required className="sm:col-span-2" value={form.userEmail} onChange={(v) => setForm({ ...form, userEmail: v })} placeholder="name@example.com" hint="যে ইমেইলে ট্রেইনির অ্যাকাউন্ট আছে।" />
              )}
              <FormField label="অবস্থা" value={form.status} onChange={(v) => setForm({ ...form, status: v })} options={STATUS_OPTIONS} />
              <FormField label="পেমেন্ট" value={form.paymentStatus} onChange={(v) => setForm({ ...form, paymentStatus: v })} options={[["free", "ফ্রি"], ["pending", "বাকি"], ["paid", "পরিশোধিত (রেকর্ড ছাড়া)"]]} />
              {needsAmount && <FormField label="কত টাকা দিয়েছেন" type="number" min="0" value={form.paidAmount} onChange={(v) => setForm({ ...form, paidAmount: v })} />}
              <FormField label="নোট" maxLength={1000} className={needsAmount ? "" : "sm:col-span-2"} value={form.notes} onChange={(v) => setForm({ ...form, notes: v })} placeholder="স্কলারশিপ" />
            </div>
            <p className="k-hint mt-3">টাকা নিয়ে ভর্তি করলে পেমেন্ট পেজের “ম্যানুয়াল পেমেন্ট” ব্যবহার করুন, তাতে রসিদ তৈরি হয়।</p>
            <div className="mt-4 flex justify-end gap-2.5">
              {rows?.length > 0 && <Btn onClick={() => setAddOpen(false)}>বাতিল</Btn>}
              <Btn v="p" type="submit" disabled={adding || (isTrainee && !form.courseId)}>
                {adding ? "যোগ হচ্ছে…" : isTrainee ? "ভর্তি করুন" : "তালিকায় যোগ করুন"}
              </Btn>
            </div>
          </form>
        )}

        {!isTrainee && rows && rows.length > 5 && (
          <div className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_170px]">
            <SearchBox value={search} onChange={setSearch} placeholder="নাম, ইমেইল বা ফোন" />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="k-inp" aria-label="অবস্থা">
              <option value="all">সব অবস্থা</option>
              {STATUS_OPTIONS.map(([value, text]) => (
                <option key={value} value={value}>
                  {text}
                </option>
              ))}
            </select>
          </div>
        )}

        {rows === null ? (
          <div className="flex items-center justify-center gap-2.5 py-10 text-ink-2">
            <Loader2 className="size-5 animate-spin" /> লোড হচ্ছে…
          </div>
        ) : visible.length === 0 ? (
          loadError ? null : <Empty icon={isTrainee ? BookOpen : Users} title={rows.length ? "এই ফিল্টারে কেউ নেই" : isTrainee ? "এখনো কোনো কোর্সে ভর্তি নন" : "এই কোর্সে এখনো কেউ ভর্তি হননি"} />
        ) : (
          <ul className="divide-y divide-line-2 border-t border-line-2">
            {visible.map((row) => {
              const busy = busyId === row._id;
              const [payText, payTone] = TRAINEE_PAYMENT_CHIP[row.paymentStatus] || [row.paymentStatus, ""];
              const open = openId === row._id;
              const draft = details[row._id] || detailsOf(row);
              const setDraft = (patch) => setDetails((d) => ({ ...d, [row._id]: { ...(d[row._id] || detailsOf(row)), ...patch } }));
              const cState = row.course ? courseState(row.course) : "published";
              const progress = Math.min(100, Math.max(0, row.progress || 0));
              return (
                <li key={row._id} aria-busy={busy} className="py-4">
                  <div className="flex flex-wrap items-start gap-x-4 gap-y-3">
                    <div className="min-w-0 flex-[1_1_14rem]">
                      <div className="font-semibold leading-snug">{isTrainee ? rowCourse(row) : rowOwner(row)}</div>
                      <div className="k-meta wrap-break-word">
                        {[
                          isTrainee ? row.courseId : row.userEmail,
                          !isTrainee && row.phone,
                          isTrainee && cState !== "published" && COURSE_STATE_LABEL[cState],
                          row.enrolledAt && `ভর্তি ${dateTime(row.enrolledAt, { time: false })}`,
                        ]
                          .filter(Boolean)
                          .join(", ")}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <Chip tone={payTone}>{payText}{row.paymentStatus === "paid" && row.paidAmount ? ` ${taka(row.paidAmount, row.currency)}` : ""}</Chip>
                        {row.certificateIssued && <Chip tone="g" icon={Award}>সনদ দেওয়া হয়েছে</Chip>}
                      </div>
                    </div>
                    <select value={row.status} disabled={busy || !mayChange} onChange={(e) => changeStatus(row, e.target.value)} aria-label={`${rowOwner(row)}: অবস্থা`} className="k-inp !w-40">
                      {STATUS_OPTIONS.map(([value, text]) => (
                        <option key={value} value={value}>
                          {text}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="mt-3 flex items-center gap-3">
                    <Bar value={progress} className="flex-1" />
                    <span className="text-sm font-semibold text-ink-2">{bn(progress)}%</span>
                    <Btn size="sm" icon={open ? ChevronUp : ChevronDown} aria-expanded={open} onClick={() => setOpenId(open ? null : row._id)}>
                      অগ্রগতি ও সনদ
                    </Btn>
                  </div>

                  {open && (
                    <div className="mt-4 rounded-xl bg-sunk p-4">
                      <fieldset disabled={!mayChange} className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                        <FormField label="অগ্রগতি (%)" type="number" min="0" max="100" value={draft.progress} onChange={(v) => setDraft({ progress: v })} />
                        <FormField label="উপস্থিতি (দিন)" type="number" min="0" step="1" value={draft.attendanceCount} onChange={(v) => setDraft({ attendanceCount: v })} />
                        <FormField label="স্কোর (১০০)" type="number" min="0" max="100" value={draft.evaluationScore} onChange={(v) => setDraft({ evaluationScore: v })} />
                        <FormField label="গ্রেড" maxLength={20} value={draft.grade} onChange={(v) => setDraft({ grade: v })} />
                        <label className="col-span-2 flex cursor-pointer items-center gap-3 font-medium sm:col-span-4">
                          <input type="checkbox" checked={draft.certificateIssued} onChange={(e) => setDraft({ certificateIssued: e.target.checked })} className="size-5 accent-brand" /> সনদ দেওয়া হয়েছে
                        </label>
                        <FormField label="সনদের লিংক" type="url" placeholder="https://" className="col-span-2 sm:col-span-4" value={draft.certificateUrl} onChange={(v) => setDraft({ certificateUrl: v })} />
                        <FormField label="নোট" rows={2} maxLength={1000} className="col-span-2 sm:col-span-4" value={draft.notes} onChange={(v) => setDraft({ notes: v })} />
                      </fieldset>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5">
                        {isSuper ? (
                          <Btn v="d" size="sm" icon={Trash2} onClick={() => removeRow(row)} disabled={busy}>
                            কোর্স থেকে সরান
                          </Btn>
                        ) : (
                          <span />
                        )}
                        <Btn v="p" size="sm" onClick={() => saveDetails(row)} disabled={busy || !mayChange}>
                          {busy ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
                        </Btn>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Modal>
  );
}
