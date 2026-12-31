'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  CreditCard,
  ListTodo,
  Lock,
  Phone,
  PhoneCall,
  RefreshCw,
  Settings2,
  SlidersHorizontal,
  StickyNote,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import DetailPane from "@/components/panel/DetailPane";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Avatar, Bar, Btn, Empty, Field, Note, SearchBox, Who, bn, taka } from "@/components/kit";
import { englishLabel, laptopLabel, quranLabel } from "@/lib/applicant";
import { batchName, batchShort } from "@/lib/batch";
import { clock, dateTime, relDay } from "@/lib/horizon";
import { useAdminAccess } from "../../AdminAccessContext";
import { AdminToast, DbErrorBanner, callApi, useConfirm, useToast, whatsappHref } from "../../_shared/admin-ui";
import { LEAD_PAYMENT_STATUSES, LEAD_STATUSES, LEAD_STATUS_META } from "@/lib/lead-helpers";

const LIMIT_OPTIONS = [10, 20, 50, 100];

/** Short names + bar colour of each lead status (the long labels stay in the selects). */
const STATUS_VIEW = {
  new: ["নতুন", "#7f9be8"],
  contacted: ["যোগাযোগ হয়েছে", "#4f6fd6"],
  interested: ["আগ্রহী", "#2f9b75"],
  follow_up: ["ফলো-আপ", "var(--sun)"],
  converted: ["ভর্তি", "var(--good)"],
  not_interested: ["আগ্রহী নয়", "#a3acc4"],
  lost: ["লস্ট", "#cf5f56"],
};

/** What went wrong with the payment, as a sentence fragment. */
const PAYMENT_TEXT = {
  PENDING: "পেমেন্ট যাচাই বাকি",
  CANCELLED: "পেমেন্ট বাতিল হয়েছে",
  FAILED: "পেমেন্ট ব্যর্থ হয়েছে",
  UNATTEMPTED: "পেমেন্ট শুরু করেননি",
  EXPIRED: "পেমেন্টের মেয়াদ শেষ",
  INVALID: "পেমেন্ট অবৈধ",
};

const GROUP_TITLE = {
  due: "আজ ফোন করার কথা",
  fresh: "এখনো যোগাযোগ হয়নি",
  later: "পরে ফোন করার কথা",
  open: "কথা চলছে",
  closed: "শেষ হয়ে গেছে",
};

const NOTE_KINDS = [
  { value: "call", label: "ফোন কল", Icon: Phone },
  { value: "whatsapp", label: "WhatsApp", Icon: WhatsAppIcon },
  { value: "note", label: "নোট", Icon: StickyNote },
];
const HISTORY_ICON = { call: Phone, whatsapp: WhatsAppIcon, note: StickyNote, status: ListTodo, assign: UserCheck, system: Settings2 };

const EMPTY_SUMMARY = {
  total: 0,
  pending: 0,
  cancelled: 0,
  failed: 0,
  unassigned: 0,
  myAssigned: 0,
  followUp: 0,
  alreadyPaidHidden: 0,
  byPayment: { all: 0 },
  byLeadStatus: { all: 0 },
};

function toLocalDateTimeInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // Format in Bangladesh time UTC+6
  const local = new Date(d.getTime() + 6 * 60 * 60 * 1000);
  const y = local.getUTCFullYear();
  const mo = String(local.getUTCMonth() + 1).padStart(2, "0");
  const day = String(local.getUTCDate()).padStart(2, "0");
  const h = String(local.getUTCHours()).padStart(2, "0");
  const mi = String(local.getUTCMinutes()).padStart(2, "0");
  return `${y}-${mo}-${day}T${h}:${mi}`;
}

function fromDhakaDateTimeInput(val) {
  if (!val) return "";
  return `${val}:00+06:00`;
}

export default function AdminLeadsClient({
  initialLeads = [],
  initialPagination = {
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
    hasNext: false,
    hasPrev: false,
    from: 0,
    to: 0,
  },
  initialSummary = null,
  initialAssigneeBreakdown = [],
  staff: initialStaff = [],
  currentAdminId = "",
  loadError: initialLoadError = null,
}) {
  const { can, isSuper } = useAdminAccess();
  const mayCreateNote = can("leads", "create") || can("leads", "update");
  const mayUpdate = can("leads", "update");
  const canPayments = can("payments", "read");
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [leads, setLeads] = useState(initialLeads);
  const [paginationMeta, setPaginationMeta] = useState(initialPagination);
  const [summary, setSummary] = useState(initialSummary || EMPTY_SUMMARY);
  const [assigneeBreakdown, setAssigneeBreakdown] = useState(initialAssigneeBreakdown);
  const [staff, setStaff] = useState(initialStaff);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [loadingPage, setLoadingPage] = useState(false);

  // Server-driven pagination & filters
  const [page, setPage] = useState(initialPagination?.page || 1);
  const [limit, setLimit] = useState(initialPagination?.limit || 20);
  const [paymentTab, setPaymentTab] = useState("all");
  const [leadStatusFilter, setLeadStatusFilter] = useState("all");
  const [assigneeFilter, setAssigneeFilter] = useState("all");
  const [trackFilter, setTrackFilter] = useState("all");
  const [hidePaid, setHidePaid] = useState(true);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const hasMountedRef = useRef(false);
  const requestSeqRef = useRef(0);

  // Selection & bulk actions
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkAssignee, setBulkAssignee] = useState("");
  const [bulkStatus, setBulkStatus] = useState("");
  const [bulkSaving, setBulkSaving] = useState(false);

  // Per-row busy, quick inline note drafts & clipboard
  const [busyId, setBusyId] = useState(null);
  const [selecting, setSelecting] = useState(false); // choosing several leads to hand over
  const [showFilters, setShowFilters] = useState(false);
  const [now] = useState(() => Date.now());

  // The open lead: beside the list on wide screens, a sheet on phones
  const [activeLeadId, setActiveLeadId] = useState(null);
  const [paneOpen, setPaneOpen] = useState(false);
  const [drafts, setDrafts] = useState({}); // unsent notes, kept while moving between leads
  const [savingNote, setSavingNote] = useState(false);

  const activeLead = useMemo(() => leads.find((l) => l._id === activeLeadId) || leads[0] || null, [leads, activeLeadId]);

  // Debounce search input before hitting the API
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch((prev) => {
        const next = search.trim();
        if (prev !== next) setPage(1);
        return next;
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchLeads = useCallback(
    async ({ silent = false, showSuccessToast = false } = {}) => {
      const seq = ++requestSeqRef.current;
      if (!silent) setLoadingPage(true);

      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("limit", String(limit));
      params.set("paymentStatus", paymentTab);
      params.set("leadStatus", leadStatusFilter);
      params.set("assignedTo", assigneeFilter);
      params.set("track", trackFilter);
      params.set("hidePaid", hidePaid ? "true" : "false");
      if (debouncedSearch) params.set("search", debouncedSearch);

      const { ok, data, message } = await callApi(`/api/admin/leads?${params.toString()}`);
      if (seq !== requestSeqRef.current) return false;
      if (!silent) setLoadingPage(false);

      if (!ok) {
        showToast(message, "error");
        return false;
      }

      setLeads(data.leads || []);
      if (data.pagination) {
        setPaginationMeta(data.pagination);
        if (data.pagination.page && data.pagination.page !== page) {
          setPage(data.pagination.page);
        }
      }
      if (data.summary) setSummary(data.summary);
      if (Array.isArray(data.assigneeBreakdown)) setAssigneeBreakdown(data.assigneeBreakdown);
      if (Array.isArray(data.staff)) setStaff(data.staff);
      setLoadError(null);
      if (!silent) setSelectedIds([]);
      if (showSuccessToast) showToast("সর্বশেষ লিড তালিকা লোড হয়েছে।");
      return true;
    },
    [page, limit, paymentTab, leadStatusFilter, assigneeFilter, trackFilter, hidePaid, debouncedSearch, showToast]
  );

  // Fetch from API whenever pagination or any server filter changes (skip initial SSR mount)
  useEffect(() => {
    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      return;
    }
    fetchLeads();
  }, [fetchLeads]);

  const reload = async () => {
    setReloading(true);
    await fetchLeads({ showSuccessToast: true });
    setReloading(false);
  };

  // Filter / pagination helpers that always reset to page 1 cleanly
  const changePaymentTab = (next) => {
    setPaymentTab(next);
    setPage(1);
  };
  const changeLeadStatus = (next) => {
    setLeadStatusFilter(next);
    setPage(1);
  };
  const changeAssigneeFilter = (next) => {
    setAssigneeFilter(next);
    setPage(1);
  };
  const changeTrackFilter = (next) => {
    setTrackFilter(next);
    setPage(1);
  };
  const changeHidePaid = (next) => {
    setHidePaid(next);
    setPage(1);
  };
  const changeLimit = (nextLimit) => {
    setLimit(Number(nextLimit) || 20);
    setPage(1);
  };
  const goToPage = (nextPage) => {
    const clamped = Math.min(Math.max(1, nextPage), paginationMeta.totalPages || 1);
    if (clamped === page) return;
    setPage(clamped);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const replaceLead = (updated) => {
    if (!updated?._id) return;
    setLeads((prev) => prev.map((l) => (l._id === updated._id ? { group: l.group, ...updated } : l)));
  };

  const replaceLeads = (updatedList) => {
    const byId = new Map((updatedList || []).map((l) => [l._id, l]));
    setLeads((prev) => prev.map((l) => (byId.has(l._id) ? { group: l.group, ...byId.get(l._id) } : l)));
  };

  // Server-backed KPI stats across the full database (not limited to current page)
  const stats = useMemo(() => {
    const byPayment = { all: summary?.total || 0 };
    for (const st of LEAD_PAYMENT_STATUSES) {
      byPayment[st] = summary?.byPayment?.[st] || 0;
    }
    const byLeadStatus = { all: summary?.total || 0 };
    for (const st of LEAD_STATUSES) {
      byLeadStatus[st] = summary?.byLeadStatus?.[st] || 0;
    }
    return {
      total: summary?.total || 0,
      pending: summary?.pending || 0,
      cancelled: summary?.cancelled || 0,
      failed: summary?.failed || 0,
      unassigned: summary?.unassigned || 0,
      myAssigned: summary?.myAssigned || 0,
      followUp: summary?.followUp || 0,
      alreadyPaidHidden: summary?.alreadyPaidHidden ?? summary?.alreadyPaidCount ?? 0,
      byPayment,
      byLeadStatus,
    };
  }, [summary]);

  const assigneeCount = useMemo(() => new Map((assigneeBreakdown || []).map((a) => [a.key, a.count || 0])), [assigneeBreakdown]);

  const handlePatchLead = async (leadId, body, successMsg) => {
    setBusyId(leadId);
    const { ok, data, message } = await callApi("/api/admin/leads", {
      method: "PATCH",
      body: { leadId, ...body },
    });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return null;
    }
    if (data.lead) replaceLead(data.lead);
    showToast(successMsg || message || "লিড আপডেট হয়েছে।");
    // Refresh KPI summary, pie chart counts, and paginated slice silently
    fetchLeads({ silent: true });
    return data.lead;
  };

  /** Adds a note (and the new follow-up time, when it was changed too). Resolves to true when saved. */
  const handleAddNote = async (lead, { kind, followUp }) => {
    const text = String(drafts[lead._id] || "").trim();
    if (!text) return false;
    setSavingNote(true);
    const body = { leadId: lead._id, text, kind };
    if (followUp) body.followUpAt = fromDhakaDateTimeInput(followUp);
    const { ok, data, message } = await callApi("/api/admin/leads", { method: "POST", body });
    setSavingNote(false);
    if (!ok) {
      showToast(message, "error");
      return false;
    }
    if (data.lead) replaceLead(data.lead);
    setDrafts((prev) => ({ ...prev, [lead._id]: "" }));
    showToast(message || "নোট রাখা হয়েছে।");
    fetchLeads({ silent: true });
    return true;
  };

  const handleDeleteNote = async (leadId, noteId) => {
    if (
      !(await confirm("এই নোটটি মুছে ফেলবেন?", {
        tone: "danger",
        title: "নোট মুছে ফেলবেন?",
      }))
    ) {
      return;
    }
    setSavingNote(true);
    const { ok, data, message } = await callApi(
      `/api/admin/leads?leadId=${encodeURIComponent(leadId)}&noteId=${encodeURIComponent(noteId)}`,
      { method: "DELETE" }
    );
    setSavingNote(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.lead) replaceLead(data.lead);
    showToast(message || "নোটটি মুছে ফেলা হয়েছে।");
  };

  const handleBulkApply = async () => {
    if (selectedIds.length === 0) return;
    if (!bulkAssignee && !bulkStatus) {
      showToast("অ্যাসাইন স্টাফ অথবা লিড স্ট্যাটাস নির্বাচন করুন।", "error");
      return;
    }
    const body = { leadIds: selectedIds };
    if (bulkAssignee) body.assignedTo = bulkAssignee === "__unassign__" ? "" : bulkAssignee;
    if (bulkStatus) body.leadStatus = bulkStatus;

    setBulkSaving(true);
    const { ok, data, message } = await callApi("/api/admin/leads", { method: "PATCH", body });
    setBulkSaving(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (Array.isArray(data.leads)) replaceLeads(data.leads);
    setSelectedIds([]);
    setSelecting(false);
    setBulkAssignee("");
    setBulkStatus("");
    showToast(message || "নির্বাচিত লিডগুলো আপডেট হয়েছে।");
    fetchLeads({ silent: true });
  };

  const isLockedByOther = (lead) =>
    !isSuper && Boolean(lead?.leadAssignedTo) && lead.leadAssignedTo !== currentAdminId;

  const toggleSelect = (id) => {
    const target = leads.find((l) => l._id === id);
    if (target && isLockedByOther(target)) return;
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    const selectableIds = leads.filter((l) => !isLockedByOther(l)).map((l) => l._id);
    const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : selectableIds);
  };

  const handleCopy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast("কপি হয়েছে।");
    } catch {
      showToast("কপি করা যায়নি।", "error");
    }
  };

  const filterCount = [paymentTab !== "all", assigneeFilter !== "all", trackFilter !== "all", !hidePaid].filter(Boolean).length;
  const filtering = filterCount > 0 || leadStatusFilter !== "all" || Boolean(debouncedSearch);
  const clearFilters = () => {
    setPaymentTab("all");
    setLeadStatusFilter("all");
    setAssigneeFilter("all");
    setTrackFilter("all");
    setHidePaid(true);
    setSearch("");
    setPage(1);
  };
  const selectable = leads.filter((l) => !isLockedByOther(l));
  const allSelected = selectable.length > 0 && selectable.every((l) => selectedIds.includes(l._id));

  /** Right-hand text of a row: the agreed time, or how old the lead is. */
  const rowTime = (lead) => {
    if (lead.leadFollowUpAt && lead.group !== "closed") {
      const at = new Date(lead.leadFollowUpAt).getTime();
      const day = relDay(at, now);
      return day === "আজ" ? clock(at) : day;
    }
    return relDay(new Date(lead.createdAt).getTime(), now);
  };

  return (
    <div aria-busy={reloading || loadingPage}>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="লিড"
        sub={`পেমেন্ট শেষ করেননি এমন ${bn(stats.total)} জন আবেদনকারী`}
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="তালিকা আবার লোড করুন" title="তালিকা আবার লোড করুন" className="ic max-sm:!flex-none" />
            {mayUpdate && leads.length > 0 && (
              <Btn
                icon={UserPlus}
                aria-pressed={selecting}
                onClick={() => {
                  setSelecting((v) => !v);
                  setSelectedIds([]);
                }}
              >
                {selecting ? "বাছাই বন্ধ করুন" : "দায়িত্ব দিন"}
              </Btn>
            )}
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      {/* Where the leads stand; each status is also a filter */}
      <section className="k-card mb-5 px-4 py-4 sm:px-5" aria-label="লিডের অবস্থা">
        <Bar className="!h-2.5" parts={LEAD_STATUSES.map((st) => [stats.byLeadStatus[st], STATUS_VIEW[st][1]])} />
        <div className="-mx-1 mt-2.5 flex gap-1 overflow-x-auto [scrollbar-width:none] md:flex-wrap md:justify-between">
          {LEAD_STATUSES.map((st) => {
            const on = leadStatusFilter === st;
            return (
              <button
                key={st}
                type="button"
                aria-pressed={on}
                onClick={() => changeLeadStatus(on ? "all" : st)}
                className={`flex min-h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-sm ${on ? "bg-brand-soft font-semibold text-brand" : "text-ink-2 hover:bg-sunk hover:text-ink"}`}
              >
                <span className="size-2.5 rounded-[3px]" style={{ background: STATUS_VIEW[st][1] }} />
                {STATUS_VIEW[st][0]} <b className="font-bold text-ink">{bn(stats.byLeadStatus[st])}</b>
              </button>
            );
          })}
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(320px,400px)_minmax(0,1fr)]">
        <div className="min-w-0">
          <div className="mb-3 flex gap-2.5">
            <SearchBox value={search} onChange={setSearch} placeholder="নাম, ফোন বা নোট" className="flex-1" />
            <button type="button" className="k-btn !h-11 px-3.5" aria-expanded={showFilters} aria-label="ফিল্টার" onClick={() => setShowFilters((v) => !v)}>
              <SlidersHorizontal />
              {filterCount > 0 && <span className="font-bold text-brand">{bn(filterCount)}</span>}
            </button>
          </div>

          {showFilters && (
            <div className="k-card k-pad mb-3 grid grid-cols-2 gap-3">
              <Field label="পেমেন্ট">
                <select value={paymentTab} onChange={(e) => changePaymentTab(e.target.value)} className="k-inp">
                  <option value="all">সব</option>
                  {LEAD_PAYMENT_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {PAYMENT_TEXT[st].replace("পেমেন্টের ", "").replace("পেমেন্ট ", "")} ({bn(stats.byPayment[st])})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="দায়িত্ব">
                <select value={assigneeFilter} onChange={(e) => changeAssigneeFilter(e.target.value)} className="k-inp">
                  <option value="all">সবাই</option>
                  <option value="me">আমার লিড ({bn(stats.myAssigned)})</option>
                  <option value="unassigned">কাউকে দেওয়া হয়নি ({bn(stats.unassigned)})</option>
                  {staff.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.fullName} ({bn(assigneeCount.get(u._id) || 0)})
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="ব্যাচ">
                <select value={trackFilter} onChange={(e) => changeTrackFilter(e.target.value)} className="k-inp">
                  <option value="all">সব ব্যাচ</option>
                  <option value="TOT-MEN">পুরুষ</option>
                  <option value="TOT-WOMEN-014">নারী</option>
                </select>
              </Field>
              <Field label="প্রতি পাতায়">
                <select value={limit} onChange={(e) => changeLimit(e.target.value)} className="k-inp">
                  {LIMIT_OPTIONS.map((n) => (
                    <option key={n} value={n}>
                      {bn(n)} জন
                    </option>
                  ))}
                </select>
              </Field>
              <label className="col-span-2 flex cursor-pointer items-center gap-2.5 text-sm">
                <input type="checkbox" checked={!hidePaid} onChange={(e) => changeHidePaid(!e.target.checked)} className="size-[18px]" />
                যাঁরা পরে টাকা দিয়েছেন তাঁদেরও দেখান ({bn(stats.alreadyPaidHidden)})
              </label>
            </div>
          )}

          {selecting && (
            <div className="k-card k-pad mb-3 space-y-3 !border-brand">
              <div className="flex items-center justify-between gap-3">
                <b className="font-semibold">{bn(selectedIds.length)} জন বাছাই করা</b>
                <Btn v="q" size="sm" onClick={toggleSelectAll}>
                  {allSelected ? "সব বাদ দিন" : "এই পাতার সবাই"}
                </Btn>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <select value={bulkAssignee} onChange={(e) => setBulkAssignee(e.target.value)} aria-label="কাকে দায়িত্ব দেবেন" className="k-inp">
                  <option value="">কাকে দেবেন</option>
                  {staff.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.fullName}
                    </option>
                  ))}
                  <option value="__unassign__">দায়িত্ব সরিয়ে নিন</option>
                </select>
                <select value={bulkStatus} onChange={(e) => setBulkStatus(e.target.value)} aria-label="নতুন অবস্থা" className="k-inp">
                  <option value="">অবস্থা একই থাকবে</option>
                  {LEAD_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {LEAD_STATUS_META[st].label}
                    </option>
                  ))}
                </select>
              </div>
              <Btn v="p" className="w-full" onClick={handleBulkApply} disabled={bulkSaving || selectedIds.length === 0 || (!bulkAssignee && !bulkStatus)}>
                {bulkSaving ? "হচ্ছে…" : `${bn(selectedIds.length)} জনের দায়িত্ব দিন`}
              </Btn>
            </div>
          )}

          <section className={`k-card overflow-hidden transition-opacity ${loadingPage ? "opacity-60" : ""}`} aria-label="কল তালিকা">
            {leads.length === 0 ? (
              <Empty
                icon={PhoneCall}
                title={loadingPage ? "লোড হচ্ছে…" : filtering ? "এই ফিল্টারে কেউ নেই" : "এখন কোনো লিড নেই"}
                action={filtering && !loadingPage ? <Btn onClick={clearFilters}>ফিল্টার মুছুন</Btn> : null}
              >
                {filtering ? "অন্য শব্দে খুঁজুন অথবা ফিল্টার মুছে দেখুন।" : "কেউ আবেদন করে পেমেন্ট শেষ না করলে এখানে আসবেন।"}
              </Empty>
            ) : (
              leads.map((lead, i) => {
                const heading = lead.group && lead.group !== leads[i - 1]?.group ? GROUP_TITLE[lead.group] : null;
                const locked = isLockedByOther(lead);
                const current = activeLead?._id === lead._id;
                return (
                  <React.Fragment key={lead._id}>
                    {heading && <h2 className="border-b border-line bg-sunk px-5 py-2 text-sm font-semibold text-ink-2">{heading}</h2>}
                    <div className="flex items-center border-b border-line-2 last:border-0">
                      {selecting && (
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(lead._id)}
                          disabled={locked}
                          onChange={() => toggleSelect(lead._id)}
                          aria-label={`${lead.userName || lead.userEmail} বাছাই করুন`}
                          className="ml-4 size-[18px] shrink-0"
                        />
                      )}
                      <button
                        type="button"
                        aria-current={current || undefined}
                        onClick={() => {
                          setActiveLeadId(lead._id);
                          setPaneOpen(true);
                        }}
                        className={`k-row grid-cols-[minmax(0,1fr)_auto] !border-0 ${current ? "xl:bg-brand-soft xl:hover:bg-brand-soft" : ""}`}
                      >
                        <Who name={lead.userName || lead.userEmail || "নাম নেই"} sub={lead.latestNote?.text || `${PAYMENT_TEXT[lead.paymentStatus] || lead.paymentStatus}, ${batchShort(lead.track)}`} />
                        <span className="flex items-center gap-1.5 text-sm font-semibold">
                          {locked && <Lock className="size-3.5 text-ink-3" aria-label={`${lead.leadAssignedName || "অন্য কারো"} দায়িত্বে`} />}
                          {rowTime(lead)}
                        </span>
                      </button>
                    </div>
                  </React.Fragment>
                );
              })
            )}
          </section>

          {paginationMeta.totalPages > 1 && (
            <nav className="mt-3 flex items-center justify-between gap-3" aria-label="পাতা">
              <Btn icon={ChevronLeft} className="ic" aria-label="আগের পাতা" disabled={page <= 1 || loadingPage} onClick={() => goToPage(page - 1)} />
              <span className="text-sm text-ink-2">
                {bn(paginationMeta.from)}–{bn(paginationMeta.to)}, মোট {bn(paginationMeta.total)} জন
              </span>
              <Btn icon={ChevronRight} className="ic" aria-label="পরের পাতা" disabled={page >= paginationMeta.totalPages || loadingPage} onClick={() => goToPage(page + 1)} />
            </nav>
          )}
        </div>

        {activeLead && (
          <DetailPane open={paneOpen} onClose={() => setPaneOpen(false)} label={activeLead.userName || "লিড"}>
            <LeadDetail
              key={activeLead._id}
              lead={activeLead}
              staff={staff}
              locked={isLockedByOther(activeLead)}
              mayUpdate={mayUpdate}
              mayNote={mayCreateNote}
              mayDeleteNote={isSuper}
              canPayments={canPayments}
              currentAdminId={currentAdminId}
              busy={busyId === activeLead._id}
              savingNote={savingNote}
              draft={drafts[activeLead._id] || ""}
              onDraft={(text) => setDrafts((prev) => ({ ...prev, [activeLead._id]: text }))}
              onPatch={(body, text) => handlePatchLead(activeLead._id, body, text)}
              onAddNote={(options) => handleAddNote(activeLead, options)}
              onDeleteNote={(noteId) => handleDeleteNote(activeLead._id, noteId)}
              onCopy={handleCopy}
            />
          </DetailPane>
        )}
      </div>
    </div>
  );
}

/** One lead: phone, status, next call, a note box and everything said so far. */
function LeadDetail({ lead, staff, locked, mayUpdate, mayNote, mayDeleteNote, canPayments, currentAdminId, busy, savingNote, draft, onDraft, onPatch, onAddNote, onDeleteNote, onCopy }) {
  const saved = toLocalDateTimeInput(lead.leadFollowUpAt);
  const [followUp, setFollowUp] = useState(saved);
  const [kind, setKind] = useState("call");
  const canEdit = mayUpdate && !locked;
  const changed = followUp !== saved;
  const info = lead.applicantInfo;
  const wa = whatsappHref(
    lead.userPhone,
    `আসসালামু আলাইকুম ${lead.userName || ""}। ফজর একাডেমি TOT কোর্সে আপনার রেজিস্ট্রেশন (${lead.tranId}) অসম্পূর্ণ রয়েছে। ভর্তিতে কোনো সহায়তার প্রয়োজন হলে জানাতে পারেন।`
  );

  const submitNote = (e) => {
    e.preventDefault();
    onAddNote({ kind, followUp: changed ? followUp : "" });
  };

  return (
    <>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 pr-10 xl:pr-0">
        <Avatar name={lead.userName || lead.userEmail} size={50} />
        <div className="min-w-0 flex-1">
          <h2 className="k-h2 wrap-break-word">{lead.userName || "নাম নেই"}</h2>
          <p className="k-sub">
            {batchName(lead.track)}, {PAYMENT_TEXT[lead.paymentStatus] || lead.paymentStatus}, {taka(lead.amount, lead.currency)}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
          {lead.userPhone && (
            <Btn v="p" icon={Phone} href={`tel:${lead.userPhone}`} className="max-sm:flex-1">
              {lead.userPhone}
            </Btn>
          )}
          {lead.userPhone && <Btn icon={Copy} className="ic" aria-label="ফোন নম্বর কপি করুন" title="ফোন নম্বর কপি করুন" onClick={() => onCopy(lead.userPhone)} />}
          {wa && (
            <Btn icon={WhatsAppIcon} href={wa} external className="max-sm:flex-1">
              WhatsApp
            </Btn>
          )}
        </div>
      </div>

      {lead.alreadyPaid && (
        <Note tone="g" icon={CheckCircle2} className="mt-4">
          একই ইমেইলে পরে পেমেন্ট হয়ে গেছে, তাই আর ফোন করার দরকার নেই।
        </Note>
      )}
      {locked && (
        <Note tone="a" icon={Lock} className="mt-4">
          এই লিড এখন {lead.leadAssignedName || "অন্য একজনের"} দায়িত্বে। আপনি দেখতে পারবেন, বদলাতে পারবেন না।
        </Note>
      )}

      <div className="mt-5 grid gap-3.5 sm:grid-cols-3">
        <Field label="অবস্থা">
          <select value={lead.leadStatus} disabled={!canEdit || busy} onChange={(e) => onPatch({ leadStatus: e.target.value })} className="k-inp">
            {LEAD_STATUSES.map((st) => (
              <option key={st} value={st}>
                {LEAD_STATUS_META[st].label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="দায়িত্বে">
          <select value={lead.leadAssignedTo || ""} disabled={!canEdit || busy} onChange={(e) => onPatch({ assignedTo: e.target.value })} className="k-inp">
            <option value="">কাউকে দেওয়া হয়নি</option>
            {staff.map((u) => (
              <option key={u._id} value={u._id}>
                {u._id === currentAdminId ? `${u.fullName} (আমি)` : u.fullName}
              </option>
            ))}
          </select>
        </Field>
        <Field label="পরের ফোন">
          <input type="datetime-local" value={followUp} disabled={!canEdit || busy} onChange={(e) => setFollowUp(e.target.value)} className="k-inp" />
        </Field>
      </div>
      {canEdit && (changed || !lead.leadAssignedTo) && (
        <div className="mt-2.5 flex flex-wrap justify-end gap-2">
          {!lead.leadAssignedTo && currentAdminId && (
            <Btn v="q" size="sm" icon={UserCheck} disabled={busy} onClick={() => onPatch({ assignedTo: currentAdminId }, "লিডটি এখন আপনার দায়িত্বে।")}>
              আমি নিচ্ছি
            </Btn>
          )}
          {changed && (
            <Btn v="p" size="sm" icon={Check} disabled={busy} onClick={() => onPatch({ followUpAt: followUp ? fromDhakaDateTimeInput(followUp) : "" }, followUp ? "পরের ফোনের সময় রাখা হয়েছে।" : "পরের ফোনের সময় মুছে গেছে।")}>
              সময় সংরক্ষণ করুন
            </Btn>
          )}
        </div>
      )}

      {mayNote && !locked && (
        <form onSubmit={submitNote} className="mt-4 rounded-xl border border-line p-3.5 focus-within:border-brand">
          <textarea
            rows={2}
            value={draft}
            onChange={(e) => onDraft(e.target.value)}
            placeholder="কী কথা হলো লিখুন…"
            aria-label="নোট"
            className="block w-full resize-y border-0 bg-transparent p-0 text-[0.9375rem] outline-none placeholder:text-ink-3 max-sm:text-base"
          />
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <div role="radiogroup" aria-label="কীভাবে যোগাযোগ হলো" className="flex flex-wrap gap-1.5">
              {NOTE_KINDS.map(({ value, label, Icon }) => (
                <button key={value} type="button" role="radio" aria-checked={kind === value} onClick={() => setKind(value)} className={`k-chip !h-8 cursor-pointer !px-3 ${kind === value ? "b" : ""}`}>
                  <Icon /> {label}
                </button>
              ))}
            </div>
            <Btn v="p" size="sm" type="submit" className="ml-auto" disabled={savingNote || !draft.trim()}>
              {savingNote ? "রাখা হচ্ছে…" : "নোট রাখুন"}
            </Btn>
          </div>
        </form>
      )}

      <h3 className="k-h3 mb-2 mt-6">আগের যোগাযোগ</h3>
      {lead.leadNotes.length === 0 ? (
        <p className="k-sub">এখনো কারো সাথে কথা হয়নি।</p>
      ) : (
        <ol>
          {lead.leadNotes.map((n, i) => {
            const Icon = HISTORY_ICON[n.kind] || StickyNote;
            return (
              <li key={n._id} className="relative flex gap-3.5 pb-4 last:pb-0">
                {i < lead.leadNotes.length - 1 && <span className="absolute bottom-0 left-[17px] top-9 w-0.5 bg-line-2" aria-hidden />}
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-line-2 text-ink-2">
                  <Icon className="size-4" />
                </span>
                <div className="min-w-0 flex-1 pt-0.5">
                  <p className="whitespace-pre-wrap wrap-break-word text-[0.9375rem]">{n.text}</p>
                  <p className="k-meta">{[n.byName || "সিস্টেম", dateTime(n.createdAt)].filter(Boolean).join(", ")}</p>
                </div>
                {mayDeleteNote && n._id && (
                  <button type="button" disabled={savingNote} onClick={() => onDeleteNote(n._id)} aria-label="নোট মুছে ফেলুন" title="নোট মুছে ফেলুন" className="k-btn ic sm shrink-0 border-transparent text-ink-3 hover:text-bad">
                    <Trash2 />
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-t border-line-2 pt-4 text-sm sm:grid-cols-4">
        {[
          ["কুরআন", quranLabel(info?.quranSkill)],
          ["ইংরেজি", englishLabel(info?.englishSkill)],
          ["ল্যাপটপ", laptopLabel(info?.hasLaptop)],
          ["শিক্ষা", info?.education],
          ["ইমেইল", lead.userEmail],
          ["TrxID", lead.tranId],
          ["আবেদন করেছেন", dateTime(lead.createdAt)],
        ]
          .filter(([, v]) => v)
          .map(([k, v]) => (
            <div key={k} className={["ইমেইল", "TrxID"].includes(k) ? "col-span-2 min-w-0 sm:col-span-1" : "min-w-0"}>
              <dt className="k-meta">{k}</dt>
              <dd className="wrap-break-word font-semibold">{v}</dd>
            </div>
          ))}
      </dl>
      {canPayments && (
        <Btn v="q" size="sm" icon={CreditCard} className="-ml-2.5 mt-3" href={`/admin/payments?tab=all&q=${encodeURIComponent(lead.tranId)}`}>
          পেমেন্টের বিস্তারিত
        </Btn>
      )}
    </>
  );
}
