'use client';

import { useState } from "react";
import { Award, ClipboardCheck, Download, ExternalLink, RefreshCw, Trash2 } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import DetailPane from "@/components/panel/DetailPane";
import { GRADES, GradeChart, RESULT_CHIP, SCORE_PARTS, ScoreBars, ScoreList } from "@/components/kit/Scores";
import { Avatar, Btn, Chip, Empty, KV, SearchBox, Who, bn } from "@/components/kit";
import { batchName, batchShort } from "@/lib/batch";
import { dateTime } from "@/lib/horizon";
import { useAdminAccess } from "../../AdminAccessContext";
import { AdminToast, DbErrorBanner, callApi, useConfirm, useToast } from "../../_shared/admin-ui";

/** English status names for the CSV (qualificationStatus in src/model/evaluation-model.js). */
const STATUS_EN = { hired: "Hired", certified: "Certified", "in-review": "In review", "retake-needed": "Retake needed" };
const cols = "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,2fr)_minmax(0,1.6fr)_64px_minmax(0,1.1fr)]";

const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

export default function AdminEvaluationsClient({ trainees = 0, initialEvaluations = [], loadError: initialLoadError }) {
  const { isSuper } = useAdminAccess(); // deleting an evaluation is super-admin only
  const [evaluations, setEvaluations] = useState(initialEvaluations);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [gradeFilter, setGradeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [paneOpen, setPaneOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/evaluations");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setEvaluations(data.evaluations || []);
    setLoadError(null);
    showToast(`${(data.evaluations || []).length} টি মূল্যায়নের সর্বশেষ তথ্য লোড হয়েছে।`);
  };

  const q = search.trim().toLowerCase();
  const filteredEvaluations = evaluations.filter((item) => {
    if (trackFilter !== "all" && item.track !== trackFilter) return false;
    if (gradeFilter !== "all" && item.grade !== gradeFilter) return false;
    if (statusFilter !== "all" && item.qualificationStatus !== statusFilter) return false;
    if (!q) return true;
    return [item.traineeName, item.traineeEmail, item.instructorName, item.remarks].some((v) => String(v || "").toLowerCase().includes(q));
  });

  const handleDelete = async (item) => {
    if (
      !(await confirm(
        `"${item.traineeName}"-এর মূল্যায়ন রেকর্ডটি স্থায়ীভাবে মুছে ফেলবেন?\n\nএটি ট্রেইনির রেজাল্টকে আন-ইভ্যালুয়েটেড অবস্থায় ফিরিয়ে দেবে।`,
        { tone: "danger", title: "মূল্যায়ন মুছে ফেলবেন?" }
      ))
    )
      return;

    setDeletingId(item._id);
    const { ok, message } = await callApi(`/api/admin/evaluations?id=${encodeURIComponent(item._id)}`, { method: "DELETE" });
    setDeletingId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setEvaluations((prev) => prev.filter((e) => e._id !== item._id));
    setPaneOpen(false);
    showToast(message || "মূল্যায়ন রেকর্ড মুছে ফেলা হয়েছে।");
  };

  const handleExportCSV = () => {
    if (filteredEvaluations.length === 0) {
      showToast("এক্সপোর্ট করার মতো কোনো ডাটা নেই", "error");
      return;
    }

    const headers = [
      "Trainee Name",
      "Email",
      "Track",
      "Makhraj Score (25)",
      "Pedagogy Score (25)",
      "Tools Score (25)",
      "Demo Score (25)",
      "Total Score (100)",
      "Grade",
      "Qualification Status",
      "Instructor",
      "Evaluated Date",
    ];

    const rows = filteredEvaluations.map((e) => [
      csvCell(e.traineeName),
      csvCell(e.traineeEmail),
      csvCell(e.track),
      e.scores?.makhrajTajweed ?? 0,
      e.scores?.childPsychologyPedagogy ?? 0,
      e.scores?.digitalClassroomTools ?? 0,
      e.scores?.microTeachingDemo ?? 0,
      e.totalScore ?? 0,
      csvCell(e.grade),
      csvCell(STATUS_EN[e.qualificationStatus] || e.qualificationStatus),
      csvCell(e.instructorName),
      csvCell(e.evaluatedAt ? new Date(e.evaluatedAt).toISOString().slice(0, 10) : ""),
    ]);

    // BOM so Excel opens Bengali names correctly.
    const csv = "﻿" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `Fajr_TOT_Evaluations_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    showToast(`${filteredEvaluations.length} টি মূল্যায়ন CSV ফাইলে ডাউনলোড হয়েছে!`);
  };

  const inBatch = evaluations.filter((e) => trackFilter === "all" || e.track === trackFilter);
  const batches = [...new Set(evaluations.map((e) => e.track).filter(Boolean))];
  const selected = filteredEvaluations.find((e) => e._id === selectedId) || filteredEvaluations[0] || null;
  const evaluatedPeople = new Set(evaluations.map((e) => String(e.traineeEmail || e.traineeId || e._id).toLowerCase())).size;
  const waiting = Math.max(0, trainees - evaluatedPeople);
  const filtering = q || trackFilter !== "all" || gradeFilter !== "all" || statusFilter !== "all";
  const clearFilters = () => {
    setSearch("");
    setTrackFilter("all");
    setGradeFilter("all");
    setStatusFilter("all");
  };

  return (
    <div>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="মূল্যায়ন"
        sub={`${bn(evaluatedPeople)} জনের মূল্যায়ন হয়েছে${waiting ? `, ${bn(waiting)} জনের বাকি` : ""}`}
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="তালিকা আবার লোড করুন" title="তালিকা আবার লোড করুন" className="ic max-sm:!flex-none" />
            <Btn icon={ClipboardCheck} href="/instructor/evaluations">
              নম্বর দিন
            </Btn>
            <Btn icon={Download} onClick={handleExportCSV}>
              CSV এক্সপোর্ট
            </Btn>
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <GradeChart list={inBatch} picked={gradeFilter} onPick={setGradeFilter} />

      <div className="my-4 grid grid-cols-3 gap-2.5 md:grid-cols-[minmax(0,1fr)_140px_130px_170px]">
        <SearchBox value={search} onChange={setSearch} placeholder="ট্রেইনি বা ইনস্ট্রাক্টরের নাম" className="col-span-3 md:col-span-1" />
        <select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} aria-label="ব্যাচ" className="k-inp">
          <option value="all">সব ব্যাচ</option>
          {batches.map((t) => (
            <option key={t} value={t}>
              {batchShort(t)}
            </option>
          ))}
        </select>
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} aria-label="গ্রেড" className="k-inp">
          <option value="all">সব গ্রেড</option>
          {GRADES.map((g) => (
            <option key={g.value} value={g.value}>
              {g.value}
            </option>
          ))}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="ফলাফল" className="k-inp">
          <option value="all">সব ফলাফল</option>
          {Object.entries(RESULT_CHIP).map(([value, [text]]) => (
            <option key={value} value={value}>
              {text}
            </option>
          ))}
        </select>
      </div>

      <div className={`panel-split ${selected ? "has-detail" : ""}`}>
        <section className="k-card min-w-0" aria-label="মূল্যায়ন তালিকা">
          {filteredEvaluations.length === 0 ? (
            <Empty
              icon={Award}
              title={evaluations.length === 0 ? "এখনো কোনো মূল্যায়ন নেই" : "এই ফিল্টারে কোনো মূল্যায়ন নেই"}
              action={filtering ? <Btn onClick={clearFilters}>ফিল্টার মুছুন</Btn> : null}
            >
              {evaluations.length === 0 ? "ইনস্ট্রাক্টর নম্বর দিলে এখানে দেখাবে।" : null}
            </Empty>
          ) : (
            <>
              <div className={`k-th max-md:hidden ${cols}`}>
                <span>ট্রেইনি</span>
                <span className="grid grid-cols-4 gap-2.5">
                  {SCORE_PARTS.map((p) => (
                    <span key={p.key} className="truncate text-xs" title={p.label}>
                      {p.short}
                    </span>
                  ))}
                </span>
                <span>মোট</span>
                <span>ফলাফল</span>
              </div>
              {filteredEvaluations.map((item) => {
                const [text, tone] = RESULT_CHIP[item.qualificationStatus] || [item.qualificationStatus || "–", ""];
                return (
                  <button
                    key={item._id}
                    type="button"
                    aria-current={selected?._id === item._id || undefined}
                    data-sel={selected?._id === item._id || undefined}
                    onClick={() => {
                      setSelectedId(item._id);
                      setPaneOpen(true);
                    }}
                    className={`k-row ${cols}`}
                  >
                    <Who name={item.traineeName || "নাম নেই"} sub={batchShort(item.track)} />
                    <ScoreBars scores={item.scores} className="max-md:hidden" />
                    <span className="whitespace-nowrap max-md:text-right">
                      <b className="text-lg font-bold">{bn(item.totalScore ?? 0)}</b> <span className="text-sm font-semibold text-ink-2">{item.grade}</span>
                      <span className="mt-0.5 block md:hidden">
                        <Chip tone={tone}>{text}</Chip>
                      </span>
                    </span>
                    <span className="max-md:hidden">
                      <Chip tone={tone}>{text}</Chip>
                    </span>
                  </button>
                );
              })}
            </>
          )}
        </section>

        {selected && (
          <DetailPane open={paneOpen} onClose={() => setPaneOpen(false)} label={selected.traineeName}>
            <div className="flex items-center gap-3.5 pr-10 xl:pr-0">
              <Avatar name={selected.traineeName} size={50} />
              <div className="min-w-0">
                <h2 className="k-h2 wrap-break-word">{selected.traineeName || "নাম নেই"}</h2>
                <p className="k-sub">{batchName(selected.track)}</p>
              </div>
            </div>
            <div className="my-5 flex items-end justify-between gap-3">
              <div>
                <span className="text-[2.75rem] font-bold leading-none">{bn(selected.totalScore ?? 0)}</span>
                <span className="ml-1.5 text-ink-2">/ ১০০</span>
              </div>
              <div className="text-right">
                <div className="mb-1 text-xl font-bold leading-none">{selected.grade || "–"}</div>
                <Chip tone={RESULT_CHIP[selected.qualificationStatus]?.[1]}>{RESULT_CHIP[selected.qualificationStatus]?.[0] || "ফলাফল নেই"}</Chip>
              </div>
            </div>
            <ScoreList scores={selected.scores} />
            {selected.remarks && (
              <div className="mt-5">
                <h3 className="k-h3">ইনস্ট্রাক্টরের মন্তব্য</h3>
                <p className="mt-1 whitespace-pre-line text-ink-2">{selected.remarks}</p>
              </div>
            )}
            <div className="mt-4">
              <KV k="মূল্যায়ন করেছেন">{selected.instructorName}</KV>
              <KV k="তারিখ">{dateTime(selected.evaluatedAt || selected.createdAt, { time: false })}</KV>
              <KV k="ইমেইল">{selected.traineeEmail}</KV>
            </div>
            <div className="mt-4">
              <Btn icon={ExternalLink} href={`/results?email=${encodeURIComponent(selected.traineeEmail || "")}`} external>
                ফলাফলের পেজ দেখুন
              </Btn>
            </div>
            {isSuper && (
              <button type="button" className="k-act d mt-3" disabled={deletingId === selected._id} onClick={() => handleDelete(selected)}>
                <Trash2 /> মূল্যায়ন মুছে ফেলুন
              </button>
            )}
          </DetailPane>
        )}
      </div>
    </div>
  );
}
