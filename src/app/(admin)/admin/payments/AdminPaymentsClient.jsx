'use client';

import React, { useState, useMemo } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  Ban,
  Check,
  CreditCard,
  Download,
  FileDown,
  FileSpreadsheet,
  FileText,
  Phone,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import DetailPane from "@/components/panel/DetailPane";
import Modal from "@/components/panel/Modal";
import MoreMenu from "@/components/panel/MoreMenu";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Btn, Chip, Empty, Field, KV, Note, SearchBox, Tabs, Who, bn, taka } from "@/components/kit";
import { PAYMENT_CHIP, batchName } from "@/lib/batch";
import { dateTime } from "@/lib/horizon";
import { useAdminAccess } from "../../AdminAccessContext";
import {
  AdminToast,
  DbErrorBanner,
  GeneratedPasswordBox,
  callApi,
  formatDate,
  formatMoney,
  trackLabel,
  useConfirm,
  useToast,
  whatsappHref,
} from "../../_shared/admin-ui";
import { convertBengaliToEnglishNumbers } from "@/lib/phone";

// Statuses an admin may set (REFUNDED is only reachable through the refund flow).
const SETTABLE_STATUSES = ["VALID", "PENDING", "FAILED", "CANCELLED", "UNATTEMPTED", "EXPIRED", "INVALID"];
const ALL_STATUSES = [...SETTABLE_STATUSES, "REFUNDED"];
const statusText = (status) => PAYMENT_CHIP[status]?.[0] || status;
const PURPOSE_LABEL = {
  registration: "নতুন রেজিস্ট্রেশন",
  "course-purchase": "কোর্স ক্রয়",
  manual: "ম্যানুয়াল",
};
const METHODS = [
  { value: "BKASH", label: "বিকাশ (bKash)" },
  { value: "NAGAD", label: "নগদ (Nagad)" },
  { value: "ROCKET", label: "রকেট (Rocket)" },
  { value: "BANK", label: "ব্যাংক ডিপোজিট / ট্রান্সফার" },
  { value: "CASH", label: "ক্যাশ / সরাসরি প্রদান" },
  { value: "CARD", label: "কার্ড (POS)" },
  { value: "OTHER", label: "অন্যান্য" },
];
const EMPTY_FORM = {
  userName: "",
  userEmail: "",
  userPhone: "",
  amount: "",
  track: "TOT-MEN",
  cardType: "BKASH",
  tranId: "",
  status: "VALID",
  notes: "",
};

/** Normalize phone string to standard 11-digit local format: 01XXXXXXXXX */
export function normalizePhone(input) {
  if (!input) return "";
  const digits = convertBengaliToEnglishNumbers(String(input)).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("880") && digits.length >= 13) return digits.slice(2);
  if (digits.startsWith("88") && digits.length >= 12) return digits.slice(2);
  if (digits.length === 10 && digits.startsWith("1")) return "0" + digits;
  return digits;
}

const netAmount = (p) => (Number(p.amount) || 0) - (Number(p.refund?.amount) || 0);

const PURPOSE_LABEL_EN = {
  registration: "New Registration",
  "course-purchase": "Course Purchase",
  manual: "Manual Entry",
};

/** Clean English date/time for PDF export (jsPDF built-in fonts are ASCII-only). */
function formatDatePdf(value) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  const datePart = d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    numberingSystem: "latn",
  });
  const timePart = d.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    numberingSystem: "latn",
  });
  return `${datePart}\n${timePart}`;
}

/** Clean ASCII track label for PDF export. */
function trackLabelPdf(track) {
  if (!track) return "-";
  const clean = convertBengaliToEnglishNumbers(String(track).trim());
  const upper = clean.toUpperCase();
  if (upper.includes("WOMEN")) return clean;
  if (upper.includes("MEN")) return clean;
  return clean.replace(/[^\x20-\x7E]/g, "") || "-";
}

/** Normalize digits/punctuation to ASCII; returns string (may still contain non-ASCII letters like Bengali names). */
function sanitizePdfPunctuation(str) {
  if (str === null || str === undefined) return "-";
  const s = convertBengaliToEnglishNumbers(String(str).trim())
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/[\u2022\u00B7]/g, "|")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"');
  return s || "-";
}

/**
 * Render non-ASCII text (e.g. Bengali trainee names) to a high-DPI PNG via HTML5 Canvas
 * so jsPDF can embed it with full browser-shaped Bengali ligatures instead of garbled bytes.
 */
function renderUnicodeTextToImage(text, maxWidthPt, fontSizePt = 8, color = "#0f172a") {
  if (typeof document === "undefined") return null;
  const scale = 3;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const fontPx = Math.round(fontSizePt * 1.333 * scale);
  const lineHeightPx = Math.round(fontPx * 1.35);
  const padPx = Math.round(2 * scale);
  const maxW = Math.max(Math.round(maxWidthPt * 1.333 * scale), 60 * scale);
  const fontStack = `600 ${fontPx}px "Hind Siliguri", "Noto Sans Bengali", "Nirmala UI", "Segoe UI", sans-serif`;

  ctx.font = fontStack;
  const words = String(text || "").trim().split(/\s+/);
  const lines = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxW - padPx * 2 && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  if (!lines.length) lines.push("-");

  canvas.width = maxW;
  canvas.height = lines.length * lineHeightPx + padPx * 2;

  ctx.font = fontStack;
  ctx.fillStyle = color;
  ctx.textBaseline = "top";
  lines.forEach((line, i) => {
    ctx.fillText(line, padPx, padPx + i * lineHeightPx);
  });

  return {
    dataUrl: canvas.toDataURL("image/png"),
    widthPt: maxW / (1.333 * scale),
    heightPt: canvas.height / (1.333 * scale),
  };
}

const escapeXml = (unsafe) => {
  return String(unsafe ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
};

/** Normalize URL ?tab=... param into one of the 4 canonical tab keys. */
function normalizeTabParam(raw) {
  const v = String(raw || "").trim().toLowerCase();
  if (v === "pending") return "pending";
  if (v === "cancel" || v === "cancelled" || v === "canceled") return "cancelled";
  if (v === "valid" || v === "valide") return "valid";
  if (v === "all") return "all";
  return "pending";
}

function tabToStatus(tabKey) {
  if (tabKey === "pending") return "PENDING";
  if (tabKey === "cancelled") return "CANCELLED";
  if (tabKey === "valid") return "VALID";
  return "all";
}

export default function AdminPaymentsClient({
  initialPayments,
  loadError: initialLoadError,
  initialTab = "pending",
  initialPhoneFilter = "all",
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Derive activeTab, statusFilter, and phoneFilter directly from URL searchParams
  // (avoids redundant state and prevents cascading renders from setState inside useEffect).
  const rawTabParam = searchParams?.get("tab") || searchParams?.get("status") || initialTab;
  const activeTab = normalizeTabParam(rawTabParam); // "pending" | "cancelled" | "valid" | "all"

  const rawStatusParam = searchParams?.get("status");
  const statusFilter =
    activeTab !== "all"
      ? tabToStatus(activeTab)
      : rawStatusParam && ALL_STATUSES.includes(rawStatusParam)
      ? rawStatusParam
      : "all";

  const rawPhoneParam = searchParams?.get("phone") || initialPhoneFilter || "all";
  const phoneFilter = ["all", "duplicate", "unique", "missing"].includes(rawPhoneParam) ? rawPhoneParam : "all";

  const [payments, setPayments] = useState(initialPayments || []);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [search, setSearch] = useState(searchParams?.get("q") || "");
  const [selectedId, setSelectedId] = useState(null);
  const [paneOpen, setPaneOpen] = useState(false); // phones: the detail sheet is open
  const [purposeFilter, setPurposeFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const updateUrlParams = (updates) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    Object.entries(updates).forEach(([k, v]) => {
      if (!v || (k === "phone" && v === "all") || (k === "status" && v === "all")) {
        params.delete(k);
      } else {
        params.set(k, v);
      }
    });
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  };

  const handleTabChange = (nextTab) => {
    const cleanTab = normalizeTabParam(nextTab);
    updateUrlParams({ tab: cleanTab, status: null });
  };

  const handleStatusDropdownChange = (nextStatus) => {
    if (nextStatus === "PENDING") {
      updateUrlParams({ tab: "pending", status: null });
    } else if (nextStatus === "CANCELLED") {
      updateUrlParams({ tab: "cancelled", status: null });
    } else if (nextStatus === "VALID") {
      updateUrlParams({ tab: "valid", status: null });
    } else if (nextStatus === "all") {
      updateUrlParams({ tab: "all", status: null });
    } else {
      updateUrlParams({ tab: "all", status: nextStatus });
    }
  };

  const handlePhoneFilterChange = (nextPhoneFilter) => {
    updateUrlParams({ tab: activeTab, phone: nextPhoneFilter });
  };

  const { can, isSuper } = useAdminAccess();
  const mayCreate = can("payments", "create"); // manual payments
  const mayUpdate = can("payments", "update"); // verify, un-verify, refund, re-validate
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  // Manual payment modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [savingPayment, setSavingPayment] = useState(false);
  const [addError, setAddError] = useState("");
  const [addResult, setAddResult] = useState(null);

  // Refund modal
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundForm, setRefundForm] = useState({ amount: "", remarks: "Course Fee Refund" });
  const [refunding, setRefunding] = useState(false);

  // Gateway re-validation tool
  const [valId, setValId] = useState("");
  const [validating, setValidating] = useState(false);

  // Compute normalized phone frequency map across all payments
  const phoneCounts = useMemo(() => {
    const map = new Map();
    payments.forEach((p) => {
      const norm = normalizePhone(p.userPhone);
      if (norm) {
        map.set(norm, (map.get(norm) || 0) + 1);
      }
    });
    return map;
  }, [payments]);

  // Statistics for phone numbers
  const { duplicatePaymentsCount, uniquePaymentsCount, missingPhoneCount, distinctDuplicatePhonesCount } = useMemo(() => {
    let dupCount = 0;
    let uqCount = 0;
    let missCount = 0;

    payments.forEach((p) => {
      const norm = normalizePhone(p.userPhone);
      if (!norm) {
        missCount++;
      } else {
        const freq = phoneCounts.get(norm) || 0;
        if (freq > 1) dupCount++;
        else if (freq === 1) uqCount++;
      }
    });

    let distinctDup = 0;
    phoneCounts.forEach((freq) => {
      if (freq > 1) distinctDup++;
    });

    return {
      duplicatePaymentsCount: dupCount,
      uniquePaymentsCount: uqCount,
      missingPhoneCount: missCount,
      distinctDuplicatePhonesCount: distinctDup,
    };
  }, [payments, phoneCounts]);

  const replacePayment = (updated) => setPayments((prev) => prev.map((p) => (p._id === updated._id ? updated : p)));

  const reload = async (silent = false) => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/payments");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return false;
    }
    setPayments(data.payments || []);
    setLoadError(null);
    if (!silent) showToast(`${(data.payments || []).length} টি পেমেন্ট রেকর্ডের সর্বশেষ তথ্য লোড হয়েছে।`);
    return true;
  };

  const handleUpdateStatus = async (p, nextStatus) => {
    if (!nextStatus || nextStatus === p.status) return;
    const who = p.userName || p.userEmail;
    let text;
    if (nextStatus === "VALID") {
      text = `${who}-এর ${formatMoney(p.amount, p.currency)} পেমেন্টটি অনুমোদন করবেন?\n\nট্রেইনির অ্যাকাউন্ট ও কোর্স চালু হবে। অ্যাকাউন্ট না থাকলে তৈরি হবে।`;
      if (!p.user) {
        text += `\n\nএই ট্রেইনির এখনো কোনো অ্যাকাউন্ট নেই। যাচাইয়ের সময় তৈরি হওয়া অ্যাকাউন্টের পাসওয়ার্ড এখানে দেখানো হবে না।`;
      }
    } else if (p.status === "VALID") {
      text = `${who}-এর যাচাই হওয়া পেমেন্টটি “${statusText(nextStatus)}” করবেন?\n\nএই পেমেন্ট থেকে পাওয়া কোর্স বন্ধ হবে। অন্য কোনো যাচাই হওয়া পেমেন্ট না থাকলে ট্রেইনির পেমেন্ট আবার বাকি দেখাবে।`;
    } else {
      text = `পেমেন্টের অবস্থা “${statusText(p.status)}” থেকে “${statusText(nextStatus)}” করবেন?`;
    }
    if (
      !(await confirm(text, {
        tone: p.status === "VALID" && nextStatus !== "VALID" ? "warning" : "primary",
        title: nextStatus === "VALID" ? "পেমেন্ট অনুমোদন করবেন?" : "অবস্থা বদলাবেন?",
        confirmLabel: nextStatus === "VALID" ? "অনুমোদন দিন" : "হ্যাঁ, বদলান",
      }))
    )
      return;

    setBusyId(p._id);
    const { ok, data, message } = await callApi("/api/admin/payments", {
      method: "PATCH",
      body: { paymentId: p._id, status: nextStatus },
    });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.payment) replacePayment(data.payment);
    showToast(message || "স্ট্যাটাস আপডেট সম্পন্ন হয়েছে।");
  };

  const handleDelete = async (p) => {
    const extra =
      p.status === "VALID"
        ? "\n\nএটি একটি যাচাইকৃত পেমেন্ট — মুছে ফেললে এই পেমেন্ট থেকে পাওয়া কোর্স এনরোলমেন্ট বাতিল হবে।"
        : "";
    if (
      !(await confirm(`TrxID ${p.tranId} পেমেন্ট রেকর্ডটি স্থায়ীভাবে মুছে ফেলবেন?${extra}`, {
        tone: "danger",
        title: "পেমেন্ট রেকর্ড মুছে ফেলবেন?",
      }))
    )
      return;

    setBusyId(p._id);
    const { ok, message } = await callApi(`/api/admin/payments?id=${encodeURIComponent(p._id)}`, { method: "DELETE" });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setPayments((prev) => prev.filter((x) => x._id !== p._id));
    showToast(message || "পেমেন্ট রেকর্ড মুছে ফেলা হয়েছে।");
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setFormData(EMPTY_FORM);
    setAddError("");
    setAddResult(null);
  };

  const handleCreateOfflinePayment = async (e) => {
    e.preventDefault();
    setSavingPayment(true);
    setAddError("");
    const body = { ...formData, amount: String(formData.amount).trim() };
    const { ok, data, message } = await callApi("/api/admin/payments", { method: "POST", body });
    setSavingPayment(false);
    if (!ok) {
      setAddError(message);
      showToast(message, "error");
      return;
    }
    if (data.payment) setPayments((prev) => [data.payment, ...prev.filter((p) => p._id !== data.payment._id)]);
    showToast(message || "ম্যানুয়াল পেমেন্ট রেকর্ড হয়েছে।");
    if (data.generatedPassword) {
      setAddResult({ email: data.user?.email || formData.userEmail, password: data.generatedPassword });
    } else {
      closeAddModal();
    }
  };

  const openRefund = (p) => {
    setRefundTarget(p);
    setRefundForm({ amount: String(p.amount ?? ""), remarks: "Course Fee Refund" });
  };

  const handleRefund = async (e) => {
    e.preventDefault();
    if (!refundTarget) return;
    const amount = Number(refundForm.amount);
    const full = !amount || amount >= Number(refundTarget.amount);
    const text = `${refundTarget.userName || refundTarget.userEmail}-কে ${formatMoney(
      amount || refundTarget.amount,
      refundTarget.currency
    )} রিফান্ড করবেন?\n\nঅনুরোধটি সরাসরি SSLCommerz গেটওয়েতে যাবে এবং ফেরত নেওয়া যাবে না।${
      full ? "\nসম্পূর্ণ রিফান্ড হলে পেমেন্টটি “ফেরত” হবে এবং ট্রেইনির কোর্স এনরোলমেন্ট বাতিল হবে।" : ""
    }`;
    if (!(await confirm(text, { tone: "danger", title: "রিফান্ড করবেন?", confirmLabel: "হ্যাঁ, রিফান্ড করুন" }))) return;

    setRefunding(true);
    const { ok, message } = await callApi("/api/payment/sslcommerz/refund", {
      method: "POST",
      body: { tranId: refundTarget.tranId, amount: amount || undefined, remarks: refundForm.remarks },
    });
    setRefunding(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setRefundTarget(null);
    showToast(message || "রিফান্ড অনুরোধ পাঠানো হয়েছে।");
    await reload(true);
  };

  const handleRefundStatus = async (p) => {
    setBusyId(p._id);
    const { ok, data, message } = await callApi(
      `/api/payment/sslcommerz/refund?refund_ref_id=${encodeURIComponent(p.refund.refId)}`
    );
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    const status = data?.data?.status || "অজানা";
    showToast(`রিফান্ড স্ট্যাটাস (গেটওয়ে): ${status}`);
    await reload(true);
  };

  const handleValidate = async (e) => {
    e.preventDefault();
    if (!valId.trim()) return;
    setValidating(true);
    const { ok, message } = await callApi("/api/payment/sslcommerz/validate", {
      method: "POST",
      body: { val_id: valId.trim() },
    });
    setValidating(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setValId("");
    showToast(message || "পেমেন্ট যাচাই সম্পন্ন হয়েছে।");
    await reload(true);
  };

  // Main Filter Logic (Search + Status + Purpose + Duplicate/Unique Phone)
  const q = search.trim().toLowerCase();
  const filtered = payments.filter((p) => {
    const matchesSearch =
      !q ||
      [p.tranId, p.userEmail, p.userName, p.userPhone, p.valId, p.bankTranId, p.courseId].some((v) =>
        String(v || "").toLowerCase().includes(q)
      );

    const matchesStatus = statusFilter === "all" || p.status === statusFilter;
    const matchesPurpose = purposeFilter === "all" || p.purpose === purposeFilter;

    const norm = normalizePhone(p.userPhone);
    const freq = norm ? phoneCounts.get(norm) || 0 : 0;

    let matchesPhone = true;
    if (phoneFilter === "duplicate") {
      matchesPhone = Boolean(norm && freq > 1);
    } else if (phoneFilter === "unique") {
      matchesPhone = Boolean(norm && freq === 1);
    } else if (phoneFilter === "missing") {
      matchesPhone = !norm;
    }

    return matchesSearch && matchesStatus && matchesPurpose && matchesPhone;
  });

  const pendingPayments = payments.filter((p) => p.status === "PENDING");
  const cancelledPayments = payments.filter((p) => p.status === "CANCELLED");
  const validPayments = payments.filter((p) => p.status === "VALID");

  const pendingCount = pendingPayments.length;

  const cancelledCount = cancelledPayments.length;

  const validCount = validPayments.length;
  const totalCollected = validPayments.reduce((acc, p) => acc + netAmount(p), 0);

  const allCount = payments.length;

  const filteredTotalNet = filtered.reduce((acc, p) => acc + netAmount(p), 0);

  const getExportTag = () => {
    const tabPart =
      activeTab === "pending"
        ? "_Pending"
        : activeTab === "cancelled"
        ? "_Cancelled"
        : activeTab === "valid"
        ? "_Valid"
        : "_All";
    const phonePart = phoneFilter === "duplicate" ? "_Duplicates" : phoneFilter === "unique" ? "_Uniques" : "";
    return `${tabPart}${phonePart}`;
  };

  // Filter description for exports
  const getFilterDescription = () => {
    const parts = [];
    if (statusFilter !== "all") parts.push(`স্ট্যাটাস: ${statusFilter}`);
    if (purposeFilter !== "all") parts.push(`ধরন: ${PURPOSE_LABEL[purposeFilter] || purposeFilter}`);
    if (phoneFilter === "duplicate") parts.push("ডুপ্লিকেট ফোন নম্বর");
    else if (phoneFilter === "unique") parts.push("ইউনিক ফোন নম্বর");
    else if (phoneFilter === "missing") parts.push("ফোন নম্বর বিহীন");
    if (search.trim()) parts.push(`সার্চ: "${search.trim()}"`);
    return parts.length ? parts.join(" • ") : "সকল পেমেন্ট রেকর্ড";
  };

  // -----------------------------------------------------------------
  // EXPORT HANDLERS (Excel .xls, CSV .csv, PDF .pdf, Print)
  // -----------------------------------------------------------------

  // 1. Export Excel (.xls formatted HTML workbook)
  const handleExportExcel = () => {
    if (filtered.length === 0) {
      showToast("এক্সপোর্ট করার মতো কোনো পেমেন্ট রেকর্ড নেই", "error");
      return;
    }

    const dateStr = new Date().toLocaleDateString("bn-BD");
    const timeStr = new Date().toLocaleTimeString("bn-BD");

    const tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta charset="utf-8" />
        <!--[if gte mso 9]>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
                <x:Name>Payment Ledger</x:Name>
                <x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheet>
          </x:ExcelWorkbook>
        </xml>
        <![endif]-->
        <style>
          body { font-family: Calibri, 'Segoe UI', Arial, sans-serif; font-size: 11pt; }
          table { border-collapse: collapse; width: 100%; margin-top: 10px; }
          th { background-color: #071328; color: #F59E0B; font-weight: bold; border: 1px solid #CBD5E1; padding: 10px 12px; text-align: left; }
          td { border: 1px solid #CBD5E1; padding: 7px 10px; vertical-align: middle; }
          .valid { background-color: #DCFCE7; color: #166534; font-weight: bold; }
          .pending { background-color: #FEF3C7; color: #92400E; font-weight: bold; }
          .failed { background-color: #FEE2E2; color: #991B1B; font-weight: bold; }
          .refunded { background-color: #F1F5F9; color: #475569; font-weight: bold; }
          .duplicate { background-color: #FEF08A; color: #854D0E; font-weight: bold; }
          .unique { color: #15803D; font-weight: bold; }
          .num { text-align: right; mso-number-format: "#,##0.00"; }
          .txt { mso-number-format: "\\@"; }
          .hdr-title { font-size: 16pt; font-weight: bold; color: #071328; }
          .hdr-sub { font-size: 10pt; color: #64748B; margin-bottom: 8px; }
        </style>
      </head>
      <body>
        <div class="hdr-title">FAJR ACADEMY — TOT PAYMENT AUDIT & FINANCIAL LEDGER</div>
        <div class="hdr-sub">
          রিপোর্ট তৈরির তারিখ: ${dateStr} (${timeStr}) | মোট রেকর্ড: ${filtered.length} টি | মোট নেট রেভিনিউ: ৳ ${filteredTotalNet.toLocaleString("en-US")} BDT | ফিল্টার: ${getFilterDescription()}
        </div>
        <table>
          <thead>
            <tr>
              <th>ক্রমিক</th>
              <th>ট্রানজেকশন আইডি (TrxID)</th>
              <th>ট্রেইনির নাম</th>
              <th>মোবাইল নম্বর</th>
              <th>ফোন স্ট্যাটাস</th>
              <th>ইমেইল</th>
              <th>কোর্স ও ট্র্যাক</th>
              <th>পেমেন্ট মাধ্যম</th>
              <th>পরিমাণ (BDT)</th>
              <th>রিফান্ড (BDT)</th>
              <th>নেট পরিমাণ (BDT)</th>
              <th>স্ট্যাটাস</th>
              <th>উদ্দেশ্য</th>
              <th>পেমেন্টের তারিখ</th>
              <th>যাচাইয়ের তারিখ</th>
              <th>যাচাইকারী</th>
              <th>নোট</th>
            </tr>
          </thead>
          <tbody>
            ${filtered
              .map((p, idx) => {
                const norm = normalizePhone(p.userPhone);
                const count = norm ? phoneCounts.get(norm) || 0 : 0;
                const dupLabel = count > 1 ? `ডুপ্লিকেট (${count} বার)` : count === 1 ? "ইউনিক" : "ফোন নেই";
                const dupClass = count > 1 ? "duplicate" : count === 1 ? "unique" : "";
                const stClass =
                  p.status === "VALID"
                    ? "valid"
                    : p.status === "PENDING"
                    ? "pending"
                    : p.status === "REFUNDED"
                    ? "refunded"
                    : "failed";

                return `
                <tr>
                  <td>${idx + 1}</td>
                  <td class="txt" style="font-family: monospace; font-weight: bold;">${escapeXml(p.tranId)}</td>
                  <td>${escapeXml(p.userName || "—")}</td>
                  <td class="txt">${escapeXml(p.userPhone || "—")}</td>
                  <td class="${dupClass}">${dupLabel}</td>
                  <td>${escapeXml(p.userEmail || "—")}</td>
                  <td>${escapeXml(p.courseId || "—")} (${escapeXml(trackLabel(p.track))})</td>
                  <td>${escapeXml(p.cardType || p.paymentMethod || "—")} (${escapeXml(p.paymentGateway || "—")})</td>
                  <td class="num">${Number(p.amount) || 0}</td>
                  <td class="num">${Number(p.refund?.amount) || 0}</td>
                  <td class="num">${netAmount(p)}</td>
                  <td class="${stClass}">${p.status || "—"}</td>
                  <td>${escapeXml(PURPOSE_LABEL[p.purpose] || p.purpose || "—")}</td>
                  <td>${formatDate(p.createdAt, true)}</td>
                  <td>${p.finalizedAt ? formatDate(p.finalizedAt, true) : "—"}</td>
                  <td>${escapeXml(p.verifiedBy || "—")}</td>
                  <td>${escapeXml(p.notes || "")}</td>
                </tr>
              `;
              })
              .join("")}
          </tbody>
          <tfoot>
            <tr style="font-weight: bold; background-color: #F8FAFC;">
              <td colspan="8" style="text-align: right;">সর্বমোট:</td>
              <td class="num">${filtered.reduce((a, b) => a + (Number(b.amount) || 0), 0)}</td>
              <td class="num">${filtered.reduce((a, b) => a + (Number(b.refund?.amount) || 0), 0)}</td>
              <td class="num">${filteredTotalNet}</td>
              <td colspan="6"></td>
            </tr>
          </tfoot>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob(["\uFEFF" + tableHtml], { type: "application/vnd.ms-excel;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Fajr_Academy_Payments${getExportTag()}_${new Date().toISOString().slice(0, 10)}.xls`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`${filtered.length} টি পেমেন্ট রেকর্ড Excel (.xls) ফাইলে ডাউনলোড হয়েছে!`);
  };

  // 2. Export CSV (.csv with UTF-8 BOM)
  const handleExportCSV = () => {
    if (filtered.length === 0) {
      showToast("এক্সপোর্ট করার মতো কোনো ডাটা নেই", "error");
      return;
    }

    const csvCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;

    const headers = [
      "SL",
      "Transaction ID",
      "Trainee Name",
      "Phone Number",
      "Phone Status",
      "Duplicate Count",
      "Email",
      "Track",
      "Course ID",
      "Method",
      "Gateway",
      "Amount (BDT)",
      "Refund (BDT)",
      "Net Amount (BDT)",
      "Status",
      "Purpose",
      "Created Date",
      "Verified Date",
      "Verified By",
      "Notes",
    ];

    const rows = filtered.map((p, idx) => {
      const norm = normalizePhone(p.userPhone);
      const count = norm ? phoneCounts.get(norm) || 0 : 0;
      const phoneStatus = count > 1 ? `Duplicate (${count}x)` : count === 1 ? "Unique" : "No Phone";

      return [
        idx + 1,
        csvCell(p.tranId),
        csvCell(p.userName),
        csvCell(p.userPhone),
        csvCell(phoneStatus),
        count,
        csvCell(p.userEmail),
        csvCell(trackLabel(p.track)),
        csvCell(p.courseId),
        csvCell(p.cardType || p.paymentMethod),
        csvCell(p.paymentGateway),
        Number(p.amount) || 0,
        Number(p.refund?.amount) || 0,
        netAmount(p),
        csvCell(p.status),
        csvCell(PURPOSE_LABEL[p.purpose] || p.purpose),
        csvCell(formatDate(p.createdAt, true)),
        csvCell(p.finalizedAt ? formatDate(p.finalizedAt, true) : ""),
        csvCell(p.verifiedBy),
        csvCell(p.notes),
      ];
    });

    const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Fajr_Academy_Payments${getExportTag()}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`${filtered.length} টি পেমেন্ট রেকর্ড CSV ফাইলে ডাউনলোড হয়েছে!`);
  };

  // 3. Export PDF (.pdf) via jsPDF + autoTable (with ASCII formatting + Canvas fallback for Unicode/Bengali names)
  const handleExportPDF = async () => {
    if (filtered.length === 0) {
      showToast("এক্সপোর্ট করার মতো কোনো ডাটা নেই", "error");
      return;
    }

    setExportingPdf(true);
    showToast("PDF ফাইল প্রস্তুত হচ্ছে...", "info");

    try {
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
      const totalGrossVal = filtered.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);
      const totalNetVal = filtered.reduce((acc, p) => acc + netAmount(p), 0);

      // Clean English Filter Description for PDF Header
      const filterParts = [];
      if (statusFilter !== "all") filterParts.push(`Status: ${statusFilter}`);
      if (purposeFilter !== "all") filterParts.push(`Purpose: ${PURPOSE_LABEL_EN[purposeFilter] || purposeFilter}`);
      if (phoneFilter === "duplicate") filterParts.push("Phone: Duplicate Numbers Only");
      else if (phoneFilter === "unique") filterParts.push("Phone: Unique Numbers Only");
      else if (phoneFilter === "missing") filterParts.push("Phone: Without Phone Number");
      if (search.trim()) {
        const cleanSearch = sanitizePdfPunctuation(search.trim());
        filterParts.push(/[^\x20-\x7E]/.test(cleanSearch) ? "Search: Custom Query" : `Search: "${cleanSearch}"`);
      }
      const filterSummaryEn = filterParts.length ? filterParts.join("  |  ") : "All Payment Records";

      // Header Banner (100% ASCII)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(15);
      doc.setTextColor(7, 19, 40);
      doc.text("FAJR ACADEMY - TOT PAYMENT AUDIT & FINANCIAL LEDGER", 28, 36);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      const now = new Date();
      const genDate = `${now.toLocaleDateString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        numberingSystem: "latn",
      })}, ${now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        numberingSystem: "latn",
      })}`;

      doc.text(
        `Generated: ${genDate}   |   Records: ${filtered.length}   |   Gross: BDT ${totalGrossVal.toLocaleString(
          "en-US"
        )}   |   Net Total: BDT ${totalNetVal.toLocaleString("en-US")}`,
        28,
        51
      );
      doc.text(`Filter: ${filterSummaryEn}`, 28, 64);

      // Columns
      const head = [
        [
          "#",
          "TrxID",
          "Trainee Name",
          "Phone Number",
          "Phone Status",
          "Email",
          "Track",
          "Method",
          "Amount (BDT)",
          "Net (BDT)",
          "Status",
          "Date & Time",
        ],
      ];

      const body = filtered.map((p, idx) => {
        const norm = normalizePhone(p.userPhone);
        const count = norm ? phoneCounts.get(norm) || 0 : 0;
        const phoneStatus = count > 1 ? `DUPLICATE (${count}x)` : count === 1 ? "UNIQUE" : "NO PHONE";

        return [
          String(idx + 1),
          sanitizePdfPunctuation(p.tranId || "-"),
          sanitizePdfPunctuation(p.userName || "-"),
          sanitizePdfPunctuation(p.userPhone || "-"),
          phoneStatus,
          sanitizePdfPunctuation(p.userEmail || "-"),
          trackLabelPdf(p.track),
          sanitizePdfPunctuation(p.cardType || p.paymentMethod || p.paymentGateway || "-"),
          (Number(p.amount) || 0).toLocaleString("en-US"),
          netAmount(p).toLocaleString("en-US"),
          sanitizePdfPunctuation(p.status || "-"),
          formatDatePdf(p.createdAt),
        ];
      });

      const colWidths = {
        0: 24,
        1: 82,
        2: 92,
        3: 72,
        4: 68,
        5: 102,
        6: 62,
        7: 52,
        8: 52,
        9: 50,
        10: 62,
        11: 67,
      };

      autoTable(doc, {
        startY: 76,
        margin: { left: 28, right: 28 },
        head: head,
        body: body,
        theme: "grid",
        styles: {
          font: "helvetica",
          fontSize: 8,
          cellPadding: 4,
          overflow: "linebreak",
          valign: "middle",
          textColor: [15, 23, 42],
          lineColor: [203, 213, 225],
          lineWidth: 0.5,
        },
        headStyles: {
          fillColor: [7, 19, 40],
          textColor: [245, 158, 11],
          fontStyle: "bold",
          halign: "left",
        },
        alternateRowStyles: { fillColor: [248, 250, 252] },
        columnStyles: {
          0: { cellWidth: colWidths[0], halign: "center" },
          1: { cellWidth: colWidths[1], fontStyle: "bold" },
          2: { cellWidth: colWidths[2] },
          3: { cellWidth: colWidths[3] },
          4: { cellWidth: colWidths[4], halign: "center" },
          5: { cellWidth: colWidths[5] },
          6: { cellWidth: colWidths[6] },
          7: { cellWidth: colWidths[7] },
          8: { cellWidth: colWidths[8], halign: "right" },
          9: { cellWidth: colWidths[9], halign: "right", fontStyle: "bold" },
          10: { cellWidth: colWidths[10], halign: "center" },
          11: { cellWidth: colWidths[11] },
        },
        didParseCell: (data) => {
          if (data.section === "body") {
            // Status styling
            if (data.column.index === 10) {
              const val = String(data.cell.raw || "");
              if (val === "VALID") {
                data.cell.styles.textColor = [22, 101, 52];
                data.cell.styles.fillColor = [220, 252, 231];
              } else if (val === "PENDING" || val === "UNATTEMPTED") {
                data.cell.styles.textColor = [146, 64, 14];
                data.cell.styles.fillColor = [254, 243, 199];
              } else if (val === "REFUNDED") {
                data.cell.styles.textColor = [71, 85, 105];
                data.cell.styles.fillColor = [241, 245, 249];
              } else {
                data.cell.styles.textColor = [153, 27, 27];
                data.cell.styles.fillColor = [254, 226, 226];
              }
              data.cell.styles.fontStyle = "bold";
            }

            // Phone duplicate / unique highlight
            if (data.column.index === 4) {
              const val = String(data.cell.raw || "");
              if (val.startsWith("DUPLICATE")) {
                data.cell.styles.fillColor = [254, 243, 199];
                data.cell.styles.textColor = [146, 64, 14];
                data.cell.styles.fontStyle = "bold";
              } else if (val === "UNIQUE") {
                data.cell.styles.textColor = [21, 128, 61];
                data.cell.styles.fontStyle = "bold";
              }
            }

            // If any cell contains non-ASCII characters (e.g. Bengali Trainee Name),
            // render via high-DPI HTML5 Canvas so jsPDF never prints mojibake bytes.
            const rawStr = String(data.cell.raw ?? "");
            if (/[^\x00-\x7F]/.test(rawStr)) {
              const cw = (colWidths[data.column.index] || 80) - 8;
              const img = renderUnicodeTextToImage(rawStr, cw, 8, "#0f172a");
              if (img) {
                data.cell._unicodeImg = img;
                data.cell.text = [""];
                if (img.heightPt + 8 > (data.cell.styles.minCellHeight || 0)) {
                  data.cell.styles.minCellHeight = img.heightPt + 8;
                }
              } else {
                data.cell.text = [rawStr.replace(/[^\x20-\x7E]/g, "") || "-"];
              }
            }
          }
        },
        didDrawCell: (data) => {
          if (data.section === "body" && data.cell._unicodeImg) {
            const img = data.cell._unicodeImg;
            const x = data.cell.x + 4;
            const y = data.cell.y + Math.max(2, (data.cell.height - img.heightPt) / 2);
            doc.addImage(img.dataUrl, "PNG", x, y, img.widthPt, img.heightPt);
          }
        },
        foot: [
          [
            "",
            "",
            "TOTAL",
            "",
            "",
            "",
            "",
            "",
            totalGrossVal.toLocaleString("en-US"),
            totalNetVal.toLocaleString("en-US"),
            "",
            "",
          ],
        ],
        footStyles: {
          fillColor: [241, 245, 249],
          textColor: [15, 23, 42],
          fontStyle: "bold",
          halign: "right",
        },
      });

      const pageCount = doc.internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Page ${i} of ${pageCount}  |  Fajr Academy Teacher Training Division`,
          28,
          doc.internal.pageSize.height - 16
        );
      }

      doc.save(`Fajr_Academy_Payments${getExportTag()}_${new Date().toISOString().slice(0, 10)}.pdf`);
      showToast(`${filtered.length} টি পেমেন্ট রেকর্ড PDF ফাইলে ডাউনলোড হয়েছে!`);
    } catch (err) {
      console.error("PDF export error:", err);
      showToast("PDF তৈরিতে সমস্যা হয়েছে: " + (err?.message || err), "error");
    } finally {
      setExportingPdf(false);
    }
  };

  // 4. Print / Save as PDF
  const handlePrint = () => {
    window.print();
  };

  const selected = filtered.find((p) => p._id === selectedId) || filtered[0] || null;
  const filtering = Boolean(q) || purposeFilter !== "all" || phoneFilter !== "all" || (activeTab === "all" && statusFilter !== "all");
  const clearFilters = () => {
    setPurposeFilter("all");
    setSearch("");
    updateUrlParams({ tab: activeTab, status: null, phone: "all", q: null });
  };
  const setForm = (key) => (e) => setFormData({ ...formData, [key]: e.target.value });
  const cols = "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)_minmax(0,0.6fr)_auto]";
  const method = (p) => p.cardType || p.paymentMethod;

  /** One payment with everything needed to decide, and the decision buttons right under it. */
  const renderDetail = (p) => {
    const busy = busyId === p._id;
    const [label, tone] = PAYMENT_CHIP[p.status] || [p.status, ""];
    const norm = normalizePhone(p.userPhone);
    const same = norm ? payments.filter((x) => x._id !== p._id && normalizePhone(x.userPhone) === norm) : [];
    const sameValid = same.filter((x) => x.status === "VALID").length;
    const canApprove = mayUpdate && p.status !== "VALID" && p.status !== "REFUNDED";
    const canRefund = mayUpdate && p.status === "VALID" && p.paymentGateway === "sslcommerz" && !p.refund?.refId;
    const wa = whatsappHref(p.userPhone, `আসসালামু আলাইকুম${p.userName ? `, ${p.userName}` : ""}। ফজর একাডেমির পেমেন্ট (${p.tranId}) সম্পর্কে যোগাযোগ করছি।`);
    return (
      <>
        <div className="flex items-start justify-between gap-3 pr-10 xl:pr-0">
          <h2 className="k-h2 min-w-0 wrap-break-word">{p.userName || p.userEmail}</h2>
          <Chip tone={tone}>{label}</Chip>
        </div>
        <div className="mt-1.5 text-[2.125rem] font-bold leading-tight">{taka(p.amount, p.currency)}</div>
        {p.refund?.refId && (
          <p className="text-sm text-bad">
            ফেরত {taka(p.refund.amount, p.currency)}
            {p.refund.status ? `, ${p.refund.status}` : ""}
          </p>
        )}
        <div className="mt-2">
          <KV k="TrxID">{p.tranId}</KV>
          <KV k="মাধ্যম">{[method(p), p.paymentGateway === "sslcommerz" ? "SSLCommerz" : p.paymentGateway].filter((v, i, a) => v && a.findIndex((x) => x?.toLowerCase() === v.toLowerCase()) === i).join(", ")}</KV>
          <KV k="কোর্স">{batchName(p.track || p.courseId)}</KV>
          <KV k="সময়">{dateTime(p.createdAt)}</KV>
          <KV k="ধরন">{PURPOSE_LABEL[p.purpose] || p.purpose}</KV>
          <KV k="ফোন">{p.userPhone}</KV>
          <KV k="ইমেইল">{p.userEmail}</KV>
          {p.finalizedAt && <KV k="যাচাই হয়েছে">{dateTime(p.finalizedAt)}</KV>}
          {p.verifiedBy && <KV k="যাচাই করেছেন">{p.verifiedBy}</KV>}
          {p.notes && <KV k="নোট">{p.notes}</KV>}
        </div>

        {same.length > 0 && (
          <Note tone="a" icon={AlertTriangle} className="mt-4" title={`একই নম্বরে আরও ${bn(same.length)}টি পেমেন্ট`}>
            {sameValid > 0 ? `${bn(sameValid)}টি আগেই যাচাই হয়েছে। অনুমোদনের আগে মিলিয়ে নিন।` : "কোনোটিই এখনো যাচাই হয়নি।"}{" "}
            <button
              type="button"
              className="cursor-pointer font-semibold text-brand underline underline-offset-2"
              onClick={() => {
                setSearch(p.userPhone);
                setPurposeFilter("all");
                updateUrlParams({ tab: "all", status: null, phone: "all" });
                setPaneOpen(false);
              }}
            >
              সব দেখুন
            </button>
          </Note>
        )}

        {canApprove && (
          <Btn v="p" size="lg" icon={Check} className="mt-4 w-full" disabled={busy} onClick={() => handleUpdateStatus(p, "VALID")}>
            {busy ? "হচ্ছে…" : "অনুমোদন দিয়ে কোর্স চালু করুন"}
          </Btn>
        )}
        <div className={`grid grid-cols-2 gap-2.5 ${canApprove ? "mt-2.5" : "mt-4"}`}>
          {wa ? (
            <Btn icon={WhatsAppIcon} href={wa} external>
              WhatsApp
            </Btn>
          ) : (
            <span />
          )}
          {canApprove && p.status !== "CANCELLED" ? (
            <Btn v="d" icon={Ban} disabled={busy} onClick={() => handleUpdateStatus(p, "CANCELLED")}>
              বাতিল করুন
            </Btn>
          ) : (
            p.userPhone && (
              <Btn icon={Phone} href={`tel:${p.userPhone}`}>
                কল করুন
              </Btn>
            )
          )}
        </div>
        {canApprove && <p className="k-hint mt-3">অনুমোদনের পর ট্রেইনি লগইন করে কোর্স দেখতে পারবেন।</p>}

        {(mayUpdate || isSuper) && (
          <div className="mt-4 border-t border-line-2 pt-3">
            {mayUpdate && p.status !== "REFUNDED" && (
              <Field label="অবস্থা বদলান" className="mb-2">
                <select value={p.status} disabled={busy} onChange={(e) => handleUpdateStatus(p, e.target.value)} className="k-inp">
                  {!SETTABLE_STATUSES.includes(p.status) && <option value={p.status}>{label}</option>}
                  {SETTABLE_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {statusText(st)}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            {mayUpdate && p.status === "VALID" && (
              <button type="button" className="k-act" disabled={busy} onClick={() => handleUpdateStatus(p, "PENDING")}>
                <Undo2 /> যাচাই তুলে নিন
              </button>
            )}
            {canRefund && (
              <button type="button" className="k-act" disabled={busy} onClick={() => openRefund(p)}>
                <RotateCcw /> টাকা ফেরত দিন
              </button>
            )}
            {p.refund?.refId && (
              <button type="button" className="k-act" disabled={busy} title={`Refund ref: ${p.refund.refId}`} onClick={() => handleRefundStatus(p)}>
                <RefreshCw className={busy ? "animate-spin" : ""} /> ফেরতের খবর নিন
              </button>
            )}
            {isSuper && (
              <button type="button" className="k-act d" disabled={busy} onClick={() => handleDelete(p)}>
                <Trash2 /> রেকর্ড মুছে ফেলুন
              </button>
            )}
          </div>
        )}
      </>
    );
  };

  return (
    <div aria-busy={reloading}>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <div className="print:hidden">
        <PageHeader
          title="পেমেন্ট"
          sub={`যাচাই হওয়া মোট ফি ${taka(totalCollected)}`}
          actions={
            <>
              <Btn icon={RefreshCw} spin={reloading} onClick={() => reload()} disabled={reloading} aria-label="তালিকা আবার লোড করুন" title="তালিকা আবার লোড করুন" className="ic max-sm:!flex-none" />
              <MoreMenu
                items={[
                  { icon: FileSpreadsheet, label: "Excel ফাইল", onSelect: handleExportExcel },
                  { icon: FileText, label: "CSV ফাইল", onSelect: handleExportCSV },
                  { icon: FileDown, label: "PDF রিপোর্ট", onSelect: handleExportPDF },
                  { icon: Printer, label: "প্রিন্ট করুন", onSelect: handlePrint },
                ]}
              >
                <button type="button" className="k-btn" disabled={exportingPdf} title={`তালিকার ${filtered.length}টি রেকর্ড নামান`}>
                  <Download /> {exportingPdf ? "তৈরি হচ্ছে…" : "এক্সপোর্ট"}
                </button>
              </MoreMenu>
              {mayCreate && (
                <Btn v="p" icon={Plus} onClick={() => setShowAddModal(true)}>
                  ম্যানুয়াল পেমেন্ট
                </Btn>
              )}
            </>
          }
        />
        <DbErrorBanner message={loadError} onRetry={() => reload()} retrying={reloading} />

        <Tabs
          label="পেমেন্টের অবস্থা"
          value={activeTab}
          onChange={handleTabChange}
          items={[
            { id: "pending", label: "যাচাই বাকি", count: pendingCount },
            { id: "cancelled", label: "বাতিল", count: cancelledCount },
            { id: "valid", label: "যাচাই হয়েছে", count: validCount },
            { id: "all", label: "সব", count: allCount },
          ]}
        />

        <div className={`my-4 grid grid-cols-2 gap-2.5 ${activeTab === "all" ? "md:grid-cols-[minmax(0,1fr)_150px_150px_170px]" : "md:grid-cols-[minmax(0,1fr)_160px_180px]"}`}>
          <SearchBox value={search} onChange={setSearch} placeholder="নাম, ফোন, ইমেইল বা TrxID" className="col-span-2 md:col-span-1" />
          {activeTab === "all" && (
            <select value={statusFilter} onChange={(e) => handleStatusDropdownChange(e.target.value)} aria-label="অবস্থা" className="k-inp max-md:col-span-2">
              <option value="all">সব অবস্থা</option>
              {ALL_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {statusText(st)}
                </option>
              ))}
            </select>
          )}
          <select value={purposeFilter} onChange={(e) => setPurposeFilter(e.target.value)} aria-label="ধরন" className="k-inp">
            <option value="all">সব ধরন</option>
            {Object.entries(PURPOSE_LABEL).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <select value={phoneFilter} onChange={(e) => handlePhoneFilterChange(e.target.value)} aria-label="ফোন নম্বর" className="k-inp">
            <option value="all">সব ফোন নম্বর</option>
            <option value="duplicate">একই নম্বরে একাধিক ({bn(duplicatePaymentsCount)})</option>
            <option value="unique">একবারই এসেছে ({bn(uniquePaymentsCount)})</option>
            <option value="missing">নম্বর নেই ({bn(missingPhoneCount)})</option>
          </select>
        </div>

        {phoneFilter === "duplicate" && (
          <Note tone="a" icon={AlertTriangle} className="mb-4">
            {bn(distinctDuplicatePhonesCount)}টি নম্বর থেকে একাধিক পেমেন্ট এসেছে, মোট {bn(duplicatePaymentsCount)}টি রেকর্ড।
          </Note>
        )}

        <div className={`panel-split ${selected ? "has-detail" : ""}`}>
          <div className="min-w-0 space-y-4">
            <section className="k-card" aria-label="পেমেন্ট তালিকা">
              {filtered.length === 0 ? (
                <Empty
                  icon={CreditCard}
                  title={payments.length === 0 ? "এখনো কোনো পেমেন্ট নেই" : filtering ? "এই ফিল্টারে কিছু নেই" : activeTab === "pending" ? "যাচাই করার মতো কিছু বাকি নেই" : "এখানে কোনো পেমেন্ট নেই"}
                  action={filtering ? <Btn onClick={clearFilters}>ফিল্টার মুছুন</Btn> : null}
                >
                  {filtering ? "অন্য শব্দে খুঁজুন অথবা ফিল্টার মুছে দেখুন।" : "নতুন পেমেন্ট এলে এখানে দেখাবে।"}
                </Empty>
              ) : (
                <>
                  <div className={`k-th max-md:hidden ${cols}`}>
                    <span>ট্রেইনি</span>
                    <span>ট্রানজেকশন</span>
                    <span>মাধ্যম</span>
                    <span>পরিমাণ</span>
                  </div>
                  {filtered.map((p) => {
                    const [label, tone] = PAYMENT_CHIP[p.status] || [p.status, ""];
                    return (
                      <button
                        key={p._id}
                        type="button"
                        aria-current={selected?._id === p._id || undefined}
                        data-sel={selected?._id === p._id || undefined}
                        onClick={() => {
                          setSelectedId(p._id);
                          setPaneOpen(true);
                        }}
                        className={`k-row ${cols}`}
                      >
                        <Who name={p.userName || p.userEmail} sub={p.userPhone || p.userEmail} />
                        <span className="min-w-0 max-md:hidden">
                          <span className="block truncate text-sm">{p.tranId}</span>
                          <span className="k-meta block truncate">{dateTime(p.createdAt)}</span>
                        </span>
                        <span className="truncate text-ink-2 max-md:hidden">{method(p) || "—"}</span>
                        <span className="flex flex-col items-end gap-1 text-right">
                          <span className="font-semibold">{taka(p.amount, p.currency)}</span>
                          {activeTab === "all" && <Chip tone={tone}>{label}</Chip>}
                          <span className="k-meta md:hidden">{dateTime(p.createdAt, { time: false })}</span>
                        </span>
                      </button>
                    );
                  })}
                </>
              )}
            </section>

            {mayUpdate && (
              <form onSubmit={handleValidate} className="k-card k-pad">
                <h2 className="k-h3">গেটওয়ে থেকে আবার যাচাই</h2>
                <p className="k-sub">টাকা কাটা গেছে কিন্তু পেমেন্ট আটকে আছে? SSLCommerz-এর val_id দিন।</p>
                <div className="mt-3 flex gap-2.5">
                  <input type="text" value={valId} onChange={(e) => setValId(e.target.value)} placeholder="val_id" aria-label="SSLCommerz val_id" className="k-inp" />
                  <Btn type="submit" disabled={validating || !valId.trim()}>
                    {validating ? "যাচাই হচ্ছে…" : "যাচাই করুন"}
                  </Btn>
                </div>
              </form>
            )}
          </div>

          {selected && (
            <DetailPane open={paneOpen} onClose={() => setPaneOpen(false)} label={`পেমেন্ট ${selected.tranId}`}>
              {renderDetail(selected)}
            </DetailPane>
          )}
        </div>
      </div>

      {/* Paper version of the current list (window.print) */}
      <div className="hidden text-black print:block">
        <h2 className="text-xl font-bold">ফজর একাডেমি, TOT পেমেন্ট হিসাব</h2>
        <p className="mb-3 text-xs">
          মোট রেকর্ড {bn(filtered.length)}টি, যাচাই হওয়া নেট {taka(filtered.filter((p) => p.status === "VALID").reduce((acc, p) => acc + netAmount(p), 0))}, ফিল্টার: {getFilterDescription()}
        </p>
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-black">
              {["নাম", "ফোন", "TrxID", "ব্যাচ", "মাধ্যম", "সময়", "অবস্থা", "পরিমাণ"].map((h) => (
                <th key={h} className="py-1 pr-2">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.map((p) => (
              <tr key={p._id} className="border-b border-gray-300">
                <td className="py-1 pr-2">{p.userName || p.userEmail}</td>
                <td className="py-1 pr-2">{p.userPhone || "—"}</td>
                <td className="py-1 pr-2">{p.tranId}</td>
                <td className="py-1 pr-2">{batchName(p.track)}</td>
                <td className="py-1 pr-2">{method(p) || "—"}</td>
                <td className="py-1 pr-2">{dateTime(p.createdAt)}</td>
                <td className="py-1 pr-2">{statusText(p.status)}</td>
                <td className="py-1">{taka(p.amount, p.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showAddModal && (
        <Modal
          title={addResult ? "পেমেন্ট যোগ হয়েছে" : "ম্যানুয়াল পেমেন্ট"}
          sub={addResult ? null : "বিকাশ, নগদ, ব্যাংক বা হাতে পাওয়া কোর্স ফি এখানে লিখুন।"}
          onClose={closeAddModal}
          footer={
            addResult ? null : (
              <>
                <Btn onClick={closeAddModal}>বাতিল</Btn>
                <Btn v="p" type="submit" form="new-payment" disabled={savingPayment}>
                  {savingPayment ? "যোগ হচ্ছে…" : formData.status === "VALID" ? "যোগ করে কোর্স চালু করুন" : "পেমেন্ট যোগ করুন"}
                </Btn>
              </>
            )
          }
        >
          {addResult ? (
            <GeneratedPasswordBox password={addResult.password} email={addResult.email} onDone={closeAddModal} />
          ) : (
            <form id="new-payment" onSubmit={handleCreateOfflinePayment} className="space-y-4">
              {addError && (
                <Note tone="r" role="alert">
                  {addError}
                </Note>
              )}
              <Field label="ট্রেইনির পুরো নাম" hint="নতুন ট্রেইনির জন্য লাগবে। আগের অ্যাকাউন্ট থাকলে না দিলেও চলে।">
                <input type="text" autoFocus value={formData.userName} onChange={setForm("userName")} className="k-inp" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="ইমেইল" required>
                  <input type="email" required value={formData.userEmail} onChange={setForm("userEmail")} placeholder="name@example.com" className="k-inp" />
                </Field>
                <Field label="ফোন">
                  <input type="tel" value={formData.userPhone} onChange={setForm("userPhone")} placeholder="01XXXXXXXXX" className="k-inp" />
                </Field>
                <Field label="ব্যাচ">
                  <select value={formData.track} onChange={setForm("track")} className="k-inp">
                    <option value="TOT-MEN">পুরুষ ব্যাচ</option>
                    <option value="TOT-WOMEN-014">নারী ব্যাচ ০১৪</option>
                  </select>
                </Field>
                <Field label="মাধ্যম">
                  <select value={formData.cardType} onChange={setForm("cardType")} className="k-inp">
                    {METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="টাকার পরিমাণ" hint="খালি রাখলে কোর্স ফি বসবে।">
                  <input type="number" min="0" inputMode="numeric" value={formData.amount} onChange={setForm("amount")} className="k-inp" />
                </Field>
                <Field label="TrxID" hint="খালি রাখলে নিজে থেকে তৈরি হবে।">
                  <input type="text" value={formData.tranId} onChange={setForm("tranId")} className="k-inp" />
                </Field>
              </div>
              <Field
                label="অবস্থা"
                hint={
                  formData.status === "PENDING"
                    ? "অ্যাকাউন্ট যাচাইয়ের সময় তৈরি হবে এবং তখন পাসওয়ার্ড এখানে দেখানো হবে না। টাকা পেয়ে গেলে “যাচাই হয়েছে” বেছে নিন।"
                    : "এখনই অ্যাকাউন্ট ও কোর্স চালু হবে।"
                }
              >
                <select value={formData.status} onChange={setForm("status")} className="k-inp">
                  <option value="VALID">টাকা পেয়েছি, যাচাই হয়েছে</option>
                  <option value="PENDING">পরে যাচাই করব</option>
                </select>
              </Field>
              <Field label="নোট">
                <textarea rows={2} maxLength={500} value={formData.notes} onChange={setForm("notes")} placeholder="যেমন: বিকাশ নম্বর 01XXXXXXXXX থেকে এসেছে" className="k-inp" />
              </Field>
            </form>
          )}
        </Modal>
      )}

      {refundTarget && (
        <Modal
          title="টাকা ফেরত দিন"
          sub={`${refundTarget.userName || refundTarget.userEmail}, ${refundTarget.tranId}`}
          width="max-w-md"
          onClose={() => setRefundTarget(null)}
          footer={
            <>
              <Btn onClick={() => setRefundTarget(null)}>বাতিল</Btn>
              <Btn v="dd" type="submit" form="refund" disabled={refunding}>
                {refunding ? "পাঠানো হচ্ছে…" : "টাকা ফেরত দিন"}
              </Btn>
            </>
          }
        >
          <form id="refund" onSubmit={handleRefund} className="space-y-4">
            <Field label="কত টাকা" hint={`সর্বোচ্চ ${taka(refundTarget.amount, refundTarget.currency)}`}>
              <input type="number" min="1" max={refundTarget.amount} value={refundForm.amount} onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })} className="k-inp" />
            </Field>
            <Field label="কারণ">
              <input type="text" maxLength={200} value={refundForm.remarks} onChange={(e) => setRefundForm({ ...refundForm, remarks: e.target.value })} className="k-inp" />
            </Field>
            <Note tone="r" icon={AlertTriangle}>
              অনুরোধ সরাসরি SSLCommerz-এ যায়, পরে ফেরানো যায় না। পুরো টাকা ফেরত দিলে ট্রেইনির কোর্স বন্ধ হবে।
            </Note>
          </form>
        </Modal>
      )}
    </div>
  );
}
