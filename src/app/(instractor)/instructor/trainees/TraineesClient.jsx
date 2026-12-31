'use client';

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, ChevronRight, Download, Loader2, Pencil, Phone, Users } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import Modal from "@/components/panel/Modal";
import FormField from "@/components/panel/FormField";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { RESULT_CHIP, ScoreBars } from "@/components/kit/Scores";
import { Avatar, Btn, Chip, Empty, KV, Note, SearchBox, Tabs, Who, bn, taka } from "@/components/kit";
import { TRAINEE_PAYMENT_CHIP, batchName, batchShort } from "@/lib/batch";
import { englishLabel, laptopLabel, quranLabel } from "@/lib/applicant";
import { dateTime } from "@/lib/horizon";
import QuickEvalModal from "../../_shared/QuickEvalModal";
import ErrorBanner from "../../_shared/ErrorBanner";
import { FlashMessage, useFlash } from "../../_shared/Flash";
import { Toast, useToast, whatsappHref } from "../../_shared/feedback";
import { apiFetch, isAbort } from "../../_shared/api";

const QURAN_SKILLS = {
  fluent: "শুদ্ধ ও সুন্দরভাবে তিলাওয়াত",
  tajweed: "তাজবীদ ও মাখরাজসহ",
  hafez: "হাফেজ / হিফজ সম্পন্ন",
  basic: "মাঝারি মান (ইমপ্রুভমেন্ট দরকার)",
};
const ENGLISH_SKILLS = {
  basic: "বেসিক",
  good: "সাবলীল",
  fluent: "ফ্লুয়েন্ট",
};
const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const TABS = [
  { id: "all", label: "সবাই", query: {} },
  { id: "men", label: "পুরুষ ব্যাচ", query: { track: "men" } },
  { id: "women", label: "নারী ব্যাচ", query: { track: "women" } },
  { id: "waiting", label: "নম্বর বাকি", query: { evaluated: "no" } },
];
const choices = (map, current) => [["", "বেছে নিন"], ...Object.entries(map), ...(current && !map[current] ? [[current, current]] : [])];
const gradeTone = (evaluation) => (RESULT_CHIP[evaluation.qualificationStatus] || ["", ""])[1];

/** RFC-4180 cell + spreadsheet-formula guard. */
function csvCell(value) {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Profile editor (PATCH /api/instructor/trainees). Sends only the fields that changed. */
function ProfileEditor({ trainee, onSaved, onCancel }) {
  const initial = {
    fullName: trainee.fullName || "",
    phone: trainee.phone || "",
    emergencyContactNumber: trainee.emergencyContactNumber || "",
    designation: trainee.designation || "",
    bloodGroup: trainee.bloodGroup || "",
    gender: trainee.gender || "",
    hasLaptop: trainee.hasLaptop || "",
    quranSkill: trainee.quranSkill || "",
    englishSkill: trainee.englishSkill || "",
    education: trainee.education || "",
    bio: trainee.bio || "",
  };
  const [values, setValues] = useState(initial);
  const [isSaving, setIsSaving] = useState(false);
  const { flash, show, clear } = useFlash();

  const set = (key) => (v) => setValues((old) => ({ ...old, [key]: v }));
  const changedKeys = Object.keys(values).filter((k) => values[k].trim() !== initial[k].trim());

  const handleSubmit = async (e) => {
    e.preventDefault();
    clear();
    if (!values.fullName.trim()) {
      show("error", "ট্রেইনির নাম খালি রাখা যাবে না।");
      return;
    }
    if (changedKeys.length === 0) {
      show("error", "কোনো পরিবর্তন করা হয়নি।");
      return;
    }
    setIsSaving(true);
    try {
      const body = { traineeId: trainee._id };
      for (const k of changedKeys) body[k] = values[k].trim();
      const data = await apiFetch("/api/instructor/trainees", { method: "PATCH", body });
      onSaved({ ...(data.trainee || {}), ...(changedKeys.includes("emergencyContactNumber") ? { emergencyContactNumber: body.emergencyContactNumber } : {}) }, data.message);
    } catch (err) {
      show("error", err.message || "ট্রেইনি তথ্য আপডেট ব্যর্থ হয়েছে");
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="পূর্ণ নাম" required maxLength={120} value={values.fullName} onChange={set("fullName")} />
        <FormField label="ফোন" inputMode="tel" value={values.phone} onChange={set("phone")} />
        <FormField label="জরুরি যোগাযোগের নম্বর" inputMode="tel" value={values.emergencyContactNumber} onChange={set("emergencyContactNumber")} hint={trainee.emergencyContactNumber === undefined ? "খালি রাখলে আগের নম্বর থাকবে।" : null} />
        <FormField label="পদবি" value={values.designation} onChange={set("designation")} />
        <FormField label="কুরআন তিলাওয়াত" value={values.quranSkill} onChange={set("quranSkill")} options={choices(QURAN_SKILLS, values.quranSkill)} />
        <FormField label="ইংরেজি" value={values.englishSkill} onChange={set("englishSkill")} options={choices(ENGLISH_SKILLS, values.englishSkill)} />
        <FormField label="ল্যাপটপ" value={values.hasLaptop} onChange={set("hasLaptop")} options={choices({ yes: "আছে", no: "নেই" })} />
        <FormField label="রক্তের গ্রুপ" value={values.bloodGroup} onChange={set("bloodGroup")} options={[["", "বেছে নিন"], ...BLOOD_GROUPS.map((g) => [g, g])]} />
        <FormField label="লিঙ্গ" value={values.gender} onChange={set("gender")} options={[["", "বেছে নিন"], ["male", "পুরুষ"], ["female", "নারী"], ["other", "অন্যান্য"]]} />
        <FormField label="শিক্ষাগত যোগ্যতা" value={values.education} onChange={set("education")} />
        <FormField label="নিজের সম্পর্কে" rows={3} maxLength={2000} className="sm:col-span-2" value={values.bio} onChange={set("bio")} />
      </div>
      <FlashMessage flash={flash} onClose={clear} className="mt-4" />
      <div className="mt-5 flex justify-end gap-2.5">
        <Btn onClick={onCancel}>বাতিল</Btn>
        <Btn v="p" type="submit" disabled={isSaving || changedKeys.length === 0}>
          {isSaving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
        </Btn>
      </div>
    </form>
  );
}

export default function TraineesClient({ initialData = null, counts = null, pageSize = 25, loadError = null }) {
  const router = useRouter();
  const [data, setData] = useState({
    trainees: initialData?.trainees || [],
    total: initialData?.total ?? 0,
    page: initialData?.page ?? 1,
    totalPages: initialData?.totalPages ?? 1,
  });
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState(null);
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState("all");
  const [waitingCount, setWaitingCount] = useState(counts?.waiting ?? null);
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [selectedTrainee, setSelectedTrainee] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [evalModalTrainee, setEvalModalTrainee] = useState(null);
  const [isExporting, setIsExporting] = useState(false);
  const { toast, showToast, hideToast } = useToast();
  const ctrlRef = useRef(null);
  const searchTimer = useRef(null);

  const buildQuery = ({ tab: tabId, payment, q, page, limit }) => {
    const qs = new URLSearchParams({ track: "all", ...TABS.find((t) => t.id === tabId).query, paymentStatus: payment, page: String(page), limit: String(limit) });
    if (q.trim()) qs.set("search", q.trim());
    return qs.toString();
  };

  const fetchPage = async (next) => {
    // Any explicit fetch supersedes a pending debounced search (its value is already in `search`).
    if (searchTimer.current) clearTimeout(searchTimer.current);
    const params = { tab, payment: paymentFilter, q: search, page: data.page, ...next };
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setLoading(true);
    setFetchError(null);
    try {
      const res = await apiFetch(`/api/instructor/trainees?${buildQuery({ ...params, limit: pageSize })}`, {
        signal: ctrl.signal,
      });
      setData({
        trainees: res.trainees || [],
        total: res.total ?? 0,
        page: res.page ?? params.page,
        totalPages: res.totalPages ?? 1,
      });
      setLoading(false);
    } catch (err) {
      if (isAbort(err)) return;
      setFetchError(err.message || "ট্রেইনি তালিকা লোড করা যায়নি।");
      setLoading(false);
    }
  };

  const changeTab = (v) => {
    setTab(v);
    fetchPage({ tab: v, page: 1 });
  };
  const changePayment = (v) => {
    setPaymentFilter(v);
    fetchPage({ payment: v, page: 1 });
  };
  const changeSearch = (v) => {
    setSearch(v);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => fetchPage({ q: v, page: 1 }), 400);
  };
  const goToPage = (p) => {
    if (p < 1 || p > data.totalPages || loading) return;
    fetchPage({ page: p });
  };

  const updateTrainee = (id, patch) => {
    setData((d) => ({ ...d, trainees: d.trainees.map((t) => (t._id === id ? { ...t, ...patch } : t)) }));
    setSelectedTrainee((s) => (s && s._id === id ? { ...s, ...patch } : s));
  };

  const handleEvalSaved = (evaluation) => {
    if (!evaluation) return;
    if (waitingCount && !data.trainees.find((t) => t._id === evaluation.traineeId)?.evaluation) setWaitingCount(waitingCount - 1);
    router.refresh(); // menu badge
    updateTrainee(evaluation.traineeId, {
      evaluation: {
        totalScore: evaluation.totalScore,
        grade: evaluation.grade,
        qualificationStatus: evaluation.qualificationStatus,
        scores: evaluation.scores,
        evaluatedAt: evaluation.evaluatedAt,
      },
    });
  };

  // Export every trainee matching the current filters (all pages), as UTF-8 CSV with BOM.
  const handleExportCSV = async () => {
    setIsExporting(true);
    try {
      const all = [];
      let page = 1;
      let totalPages = 1;
      do {
        const res = await apiFetch(
          `/api/instructor/trainees?${buildQuery({ tab, payment: paymentFilter, q: search, page, limit: 100 })}`
        );
        all.push(...(res.trainees || []));
        totalPages = res.totalPages || 1;
        page += 1;
      } while (page <= totalPages && page <= 200);

      const rows = all;
      if (rows.length === 0) {
        showToast("এই ফিল্টারে কোনো ট্রেইনি নেই।", "error");
        return;
      }

      const headers = [
        "Name", "Email", "Phone", "Track", "Designation", "PaymentStatus", "PaidAmount", "TranId",
        "QuranSkill", "EnglishSkill", "HasLaptop", "Education", "BloodGroup",
        "Grade", "TotalScore", "QualificationStatus", "EvaluatedAt", "RegisteredAt",
      ];
      const lines = rows.map((t) =>
        [
          t.fullName,
          t.email,
          t.phone,
          t.track,
          t.designation,
          t.paymentStatus,
          t.paidAmount ?? 0,
          t.tranId,
          t.quranSkill,
          t.englishSkill,
          t.hasLaptop,
          t.education,
          t.bloodGroup,
          t.evaluation?.grade ?? "",
          t.evaluation?.totalScore ?? "",
          t.evaluation?.qualificationStatus ?? "",
          t.evaluation?.evaluatedAt ? new Date(t.evaluation.evaluatedAt).toISOString() : "",
          t.createdAt ? new Date(t.createdAt).toISOString() : "",
        ]
          .map(csvCell)
          .join(",")
      );
      const csv = "﻿" + [headers.map(csvCell).join(","), ...lines].join("\r\n");
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `fajr_tot_trainees_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`${bn(rows.length)} জন ট্রেইনির তথ্য CSV ফাইলে নামানো হয়েছে।`);
    } catch (err) {
      showToast(err.message || "CSV ফাইল তৈরি করা যায়নি।", "error");
    } finally {
      setIsExporting(false);
    }
  };

  const openProfile = (t) => {
    setSelectedTrainee(t);
    setIsEditing(false);
  };

  const sel = selectedTrainee;
  const selWa = sel ? whatsappHref(sel.phone) : null;
  const filtering = Boolean(search.trim()) || paymentFilter !== "all" || tab !== "all";
  const cols = "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.5fr)_90px_minmax(0,1fr)_auto] xl:grid-cols-[minmax(0,1.5fr)_90px_minmax(0,1fr)_72px_140px_190px]";

  return (
    <div>
      <PageHeader
        title="ট্রেইনি তালিকা"
        sub={counts ? `দুই ব্যাচে ${bn(counts.total)} জন` : "দুই ব্যাচের সব ট্রেইনি"}
        actions={
          <Btn icon={isExporting ? Loader2 : Download} spin={isExporting} onClick={handleExportCSV} disabled={isExporting}>
            {isExporting ? "তৈরি হচ্ছে…" : "CSV এক্সপোর্ট"}
          </Btn>
        }
      />
      <ErrorBanner message={loadError} />

      <Tabs
        label="ট্রেইনি"
        value={tab}
        onChange={changeTab}
        items={TABS.map((t) => ({ id: t.id, label: t.label, count: counts ? { all: counts.total, men: counts.men, women: counts.women, waiting: waitingCount }[t.id] : undefined }))}
      />
      <div className="my-4 grid grid-cols-1 gap-2.5 sm:grid-cols-[minmax(0,1fr)_170px]">
        <SearchBox value={search} onChange={changeSearch} placeholder="নাম, ফোন, ইমেইল বা TrxID" />
        <select value={paymentFilter} onChange={(e) => changePayment(e.target.value)} className="k-inp" aria-label="পেমেন্ট">
          <option value="all">সব পেমেন্ট</option>
          {Object.entries(TRAINEE_PAYMENT_CHIP).map(([value, [text]]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </div>

      {fetchError && (
        <Note tone="r" role="alert" title={fetchError} className="mb-4">
          <button type="button" onClick={() => fetchPage({})} className="cursor-pointer font-semibold underline">
            আবার চেষ্টা করুন
          </button>
        </Note>
      )}

      <div className="k-card" aria-busy={loading}>
        <div className={`k-th max-md:!hidden ${cols}`}>
          <span>ট্রেইনি</span>
          <span>ব্যাচ</span>
          <span>কুরআন তিলাওয়াত</span>
          <span className="max-xl:hidden">ল্যাপটপ</span>
          <span className="max-xl:hidden">নম্বর</span>
          <span />
        </div>
        <div className={loading ? "opacity-60 transition-opacity" : ""}>
          {data.trainees.length === 0 ? (
            <Empty icon={Users} title={loading ? "লোড হচ্ছে…" : filtering ? "এই ফিল্টারে কেউ নেই" : "এখনো কোনো ট্রেইনি নেই"} />
          ) : (
            data.trainees.map((t) => {
              const wa = whatsappHref(t.phone);
              const score = t.evaluation && (
                <span className="flex items-center gap-2">
                  <b className="text-[1.1875rem] font-bold leading-none">{bn(t.evaluation.totalScore)}</b>
                  <Chip tone={gradeTone(t.evaluation)}>{t.evaluation.grade}</Chip>
                </span>
              );
              return (
                <div key={t._id} className={`k-row ${cols}`}>
                  <button type="button" onClick={() => openProfile(t)} className="group min-w-0 cursor-pointer text-left" aria-label={`${t.fullName}: প্রোফাইল দেখুন`}>
                    <Who name={t.fullName} src={t.avatar} sub={t.phone || t.email} className="group-hover:[&_.font-semibold]:text-brand" />
                    <span className="mt-1.5 flex flex-wrap items-center gap-2 pl-12 text-sm text-ink-2 xl:hidden">
                      <span className="md:hidden">{batchShort(t.track)}</span>
                      {t.hasLaptop === "no" && <span className="font-semibold text-sun-ink">ল্যাপটপ নেই</span>}
                      {score || "নম্বর দেওয়া হয়নি"}
                    </span>
                  </button>
                  <span className="max-md:hidden">{batchShort(t.track)}</span>
                  <span className="max-md:hidden">{quranLabel(t.quranSkill) || "–"}</span>
                  <span className={`max-xl:hidden ${t.hasLaptop === "no" ? "font-semibold text-sun-ink" : ""}`}>{laptopLabel(t.hasLaptop) || "–"}</span>
                  <span className="max-xl:hidden">{score || <span className="k-sub">এখনো দেওয়া হয়নি</span>}</span>
                  <span className="flex justify-end gap-2">
                    {wa && <Btn size="ic" className="sm max-sm:!hidden" icon={WhatsAppIcon} href={wa} external aria-label={`${t.fullName}: WhatsApp`} title="WhatsApp" />}
                    <Btn v={t.evaluation ? undefined : "p"} size="sm" onClick={() => setEvalModalTrainee(t)}>
                      {t.evaluation ? "নম্বর বদলান" : "নম্বর দিন"}
                    </Btn>
                  </span>
                </div>
              );
            })
          )}
        </div>
      </div>

      {(data.totalPages > 1 || filtering) && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <span className="k-sub">
            {bn(data.total)} জন{data.totalPages > 1 ? `, পৃষ্ঠা ${bn(data.page)}/${bn(data.totalPages)}` : ""}
          </span>
          {data.totalPages > 1 && (
            <span className="flex gap-2">
              <Btn size="sm" icon={ChevronLeft} onClick={() => goToPage(data.page - 1)} disabled={data.page <= 1 || loading}>
                আগের
              </Btn>
              <Btn size="sm" onClick={() => goToPage(data.page + 1)} disabled={data.page >= data.totalPages || loading}>
                পরের <ChevronRight />
              </Btn>
            </span>
          )}
        </div>
      )}

      {sel && (
        <Modal title={isEditing ? "তথ্য ঠিক করুন" : "ট্রেইনির প্রোফাইল"} sub={isEditing ? sel.fullName : null} width="max-w-xl" onClose={() => setSelectedTrainee(null)}>
          {isEditing ? (
            <ProfileEditor
              key={sel._id}
              trainee={sel}
              onCancel={() => setIsEditing(false)}
              onSaved={(updated, message) => {
                updateTrainee(sel._id, updated);
                setIsEditing(false);
                showToast(message || "ট্রেইনির তথ্য আপডেট হয়েছে।");
              }}
            />
          ) : (
            <>
              <div className="flex items-center gap-3.5">
                <Avatar name={sel.fullName} src={sel.avatar} size={50} />
                <div className="min-w-0">
                  <div className="k-h2 wrap-break-word">{sel.fullName}</div>
                  <div className="k-sub">{[batchName(sel.track), sel.designation].filter(Boolean).join(", ")}</div>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {sel.phone && (
                  <Btn size="sm" icon={Phone} href={`tel:${sel.phone}`}>
                    কল করুন
                  </Btn>
                )}
                {selWa && (
                  <Btn size="sm" icon={WhatsAppIcon} href={selWa} external>
                    WhatsApp
                  </Btn>
                )}
                <Btn size="sm" icon={Pencil} onClick={() => setIsEditing(true)}>
                  তথ্য ঠিক করুন
                </Btn>
              </div>
              <div className="mt-3">
                <KV k="ফোন">{sel.phone}</KV>
                <KV k="ইমেইল">{sel.email}</KV>
                <KV k="পেমেন্ট">
                  {(TRAINEE_PAYMENT_CHIP[sel.paymentStatus] || [sel.paymentStatus])[0]}
                  {sel.paymentStatus === "paid" ? `, ${taka(sel.paidAmount)}` : ""}
                </KV>
                {sel.tranId && <KV k="TrxID">{sel.tranId}</KV>}
                <KV k="কুরআন তিলাওয়াত">{quranLabel(sel.quranSkill)}</KV>
                <KV k="ইংরেজি">{englishLabel(sel.englishSkill)}</KV>
                <KV k="ল্যাপটপ">{laptopLabel(sel.hasLaptop)}</KV>
                {sel.bloodGroup && <KV k="রক্তের গ্রুপ">{sel.bloodGroup}</KV>}
                {sel.education && <KV k="শিক্ষা">{sel.education}</KV>}
                <KV k="রেজিস্ট্রেশন">{dateTime(sel.createdAt, { time: false })}</KV>
              </div>
              {sel.bio && <p className="mt-3 whitespace-pre-line text-[0.9375rem] text-ink-2">{sel.bio}</p>}
              <div className="mt-4 rounded-xl bg-sunk p-4">
                {sel.evaluation ? (
                  <>
                    <div className="mb-3 flex flex-wrap items-center gap-2">
                      <b className="text-2xl font-bold leading-none">{bn(sel.evaluation.totalScore)}</b>
                      <span className="k-meta mr-1">/১০০</span>
                      <Chip tone={gradeTone(sel.evaluation)}>গ্রেড {sel.evaluation.grade}</Chip>
                      <Chip tone={gradeTone(sel.evaluation)}>{(RESULT_CHIP[sel.evaluation.qualificationStatus] || ["–"])[0]}</Chip>
                    </div>
                    <ScoreBars scores={sel.evaluation.scores} />
                  </>
                ) : (
                  <span className="k-sub">এখনো নম্বর দেওয়া হয়নি</span>
                )}
                <Btn
                  v={sel.evaluation ? undefined : "p"}
                  size="sm"
                  className="mt-3.5"
                  onClick={() => {
                    setSelectedTrainee(null);
                    setEvalModalTrainee(sel);
                  }}
                >
                  {sel.evaluation ? "নম্বর বদলান" : "নম্বর দিন"}
                </Btn>
              </div>
            </>
          )}
        </Modal>
      )}

      {evalModalTrainee && <QuickEvalModal key={evalModalTrainee._id} trainee={evalModalTrainee} onClose={() => setEvalModalTrainee(null)} onSaved={handleEvalSaved} />}
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
