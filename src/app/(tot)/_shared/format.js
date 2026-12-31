/**
 * Pure display helpers for the trainee (TOT) panel. No database / browser access,
 * so they are safe in both server and client components.
 */

const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

/** "2026" → "২০২৬" */
export const toBn = (value) => String(value ?? "").replace(/\d/g, (d) => BN_DIGITS[d]);

/** "০১২" → "012" */
export const fromBnDigits = (value) => String(value ?? "").replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)));

/** ৳১,০০০ (BDT) or "১,০০০ USD" for other currencies. */
export function formatAmount(amount, currency = "BDT") {
  const n = Number(amount);
  if (!Number.isFinite(n)) return "—";
  // en-IN grouping (১,০০,০০০) + Bengali digits: identical on the server and in every browser.
  const num = toBn(n.toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  return !currency || currency === "BDT" ? `৳${num}` : `${num} ${currency}`;
}

const BN_MONTH_NAMES = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const EN_MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000; // Asia/Dhaka is UTC+6 all year (no DST)

function dhakaParts(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  const local = new Date(d.getTime() + DHAKA_OFFSET_MS);
  return {
    day: local.getUTCDate(),
    month: local.getUTCMonth(),
    year: local.getUTCFullYear(),
    hours: local.getUTCHours(),
    minutes: local.getUTCMinutes(),
  };
}

/** রাত / ভোর / সকাল / দুপুর / বিকাল / সন্ধ্যা for an hour 0–23. */
export const dayPart = (h) => (h < 4 ? "রাত" : h < 6 ? "ভোর" : h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত");

/**
 * Bengali date (optionally with time) in Bangladesh time. Built by hand instead of
 * toLocaleString so the server render and the browser hydrate to the same text.
 */
export function formatDate(value, { time = false } = {}) {
  const p = dhakaParts(value);
  if (!p) return value ? String(value) : "";
  const date = `${toBn(p.day)} ${BN_MONTH_NAMES[p.month]} ${toBn(p.year)}`;
  if (!time) return date;
  return `${date}, ${dayPart(p.hours)} ${toBn(p.hours % 12 || 12)}:${toBn(String(p.minutes).padStart(2, "0"))}`;
}

/** "20 October 2026" (Bangladesh time) for English text such as certificates. */
export function formatDateEn(value) {
  const p = dhakaParts(value);
  return p ? `${p.day} ${EN_MONTH_NAMES[p.month]} ${p.year}` : "";
}

/* ------------------------------ Payments ------------------------------ */

/** status → [text, chip tone] */
export const PAYMENT_STATUS = {
  VALID: ["সফল", "g"],
  PENDING: ["যাচাই হচ্ছে", "a"],
  FAILED: ["ব্যর্থ", "r"],
  CANCELLED: ["বাতিল", ""],
  UNATTEMPTED: ["পেমেন্ট হয়নি", ""],
  EXPIRED: ["মেয়াদ শেষ", ""],
  INVALID: ["যাচাইয়ে মেলেনি", "r"],
  REFUNDED: ["টাকা ফেরত", "b"],
};

export const paymentStatusInfo = (status) => PAYMENT_STATUS[String(status || "").toUpperCase()] || [status || "অজানা", ""];

/** Payment attempts that can simply be retried from the checkout page. */
export const RETRYABLE_PAYMENT = ["FAILED", "CANCELLED", "UNATTEMPTED", "EXPIRED", "INVALID"];

export const PAYMENT_PURPOSE = {
  registration: "কোর্স ফি",
  "course-purchase": "নতুন কোর্স",
  manual: "অফিসে জমা দেওয়া ফি",
};

const METHODS = [
  [/bkash/i, "বিকাশ"],
  [/nagad/i, "নগদ"],
  [/rocket|dbbl.?mobile/i, "রকেট"],
  [/upay/i, "উপায়"],
  [/visa/i, "ভিসা কার্ড"],
  [/master/i, "মাস্টারকার্ড"],
  [/amex|american/i, "অ্যামেক্স কার্ড"],
  [/bank/i, "ব্যাংক"],
  [/cash/i, "নগদ টাকা"],
  [/manual/i, "অফিসে জমা"],
  [/sslcommerz/i, "অনলাইন পেমেন্ট"],
];

/** বিকাশ / নগদ / ভিসা কার্ড …; anything unknown is shown as it was stored. */
export function paymentMethodText(p) {
  const raw = p?.cardType || p?.paymentMethod || (p?.purpose === "manual" ? "MANUAL" : "SSLCOMMERZ");
  return METHODS.find(([re]) => re.test(raw))?.[1] || raw;
}

/** Checkout link for a course. The checkout page charges the server-side course fee. */
export const checkoutHref = (courseId) =>
  courseId ? `/payment/ssl-checkout?course=${encodeURIComponent(courseId)}` : "/payment/ssl-checkout";

/* ----------------------------- Evaluations ---------------------------- */

export const EVAL_STATUS = {
  hired: {
    label: "নিয়োগের যোগ্য",
    tone: "g",
    title: "অভিনন্দন, আপনি শিক্ষক হওয়ার যোগ্যতা অর্জন করেছেন",
    next: "আপনি সনদ পেয়েছেন এবং ফজর একাডেমির শিক্ষক প্যানেলের জন্য নির্বাচিত হয়েছেন। কাজ শুরুর বিষয়ে জানতে একাডেমিতে যোগাযোগ করুন।",
  },
  certified: {
    label: "সনদপ্রাপ্ত",
    tone: "g",
    title: "অভিনন্দন, আপনি সনদ পেয়েছেন",
    next: "৮৫ বা তার বেশি নম্বর পেলে ফজর একাডেমিতে শিক্ষক হিসেবে নিয়োগের যোগ্য হবেন। আবার মূল্যায়ন দিতে চাইলে একাডেমিতে জানান।",
  },
  "in-review": {
    label: "পর্যালোচনায়",
    tone: "a",
    title: "আপনার ফলাফল পর্যালোচনায় আছে",
    next: "মূল্যায়ন শেষ হয়েছে, চূড়ান্ত সিদ্ধান্ত বাকি। সিদ্ধান্ত হলে সনদ পাবেন কি না, এখানেই দেখতে পাবেন।",
  },
  "retake-needed": {
    label: "আবার দিতে হবে",
    tone: "r",
    title: "মূল্যায়ন আবার দিতে হবে",
    next: "এবার প্রয়োজনীয় নম্বর হয়নি। প্রশিক্ষকের পরামর্শ অনুযায়ী অনুশীলন করে আবার মূল্যায়ন দিন। তারিখ ঠিক করতে একাডেমিতে যোগাযোগ করুন।",
  },
};

export const evalStatusInfo = (status) =>
  EVAL_STATUS[status] || { label: status || "অজানা", tone: "", title: "আপনার ফলাফল", next: "ফলাফল নিয়ে প্রশ্ন থাকলে একাডেমিতে যোগাযোগ করুন।" };

/** Certificates exist only for hired / certified trainees. */
export const canHaveCertificate = (status) => status === "hired" || status === "certified";

export const GRADE_SCALE = [
  { grade: "A+", min: 85, status: "hired" },
  { grade: "A", min: 75, status: "certified" },
  { grade: "B+", min: 65, status: "certified" },
  { grade: "B", min: 50, status: "in-review" },
  { grade: "C", min: 40, status: "retake-needed" },
  { grade: "F", min: 0, status: "retake-needed" },
];

/** Lowest score that earns a certificate (B+). */
export const CERTIFICATE_MIN_SCORE = 65;

export const HELPLINE = { phone: "01857-381244", whatsapp: "https://wa.me/8801857381244" };

/* ------------------------------ Trainee ------------------------------ */

/** Same trainee-ID convention as the instructor panel (TOT-PAID-… → TOT-TR-…). */
export function traineeIdOf(user) {
  if (!user) return "—";
  if (user.employeeId) return user.employeeId;
  if (user.tranId) return String(user.tranId).replace(/^TOT-PAID-/, "TOT-TR-");
  return user._id ? `TOT-TR-${String(user._id).slice(-6).toUpperCase()}` : "—";
}

export const QURAN_SKILLS = [
  { value: "fluent", label: "শুদ্ধ ও সুন্দরভাবে তিলাওয়াত করতে পারি" },
  { value: "tajweed", label: "তাজবীদ ও মাখরাজসহ পারি" },
  { value: "hafez", label: "আমি হাফেজ / হিফজ সম্পন্ন" },
  { value: "basic", label: "মাঝারি মানের (ইমপ্রুভমেন্ট দরকার)" },
];

export const ENGLISH_SKILLS = [
  { value: "basic", label: "বেসিক ইংরেজি জানি ও বুঝি" },
  { value: "good", label: "সাবলীলভাবে কথা বলতে ও বোঝাতে পারি" },
  { value: "fluent", label: "ফ্লুয়েন্ট (আন্তর্জাতিক শিক্ষার্থীদের পড়াতে সক্ষম)" },
];

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

/* ------------------------------- Links ------------------------------- */

// Seed / model-default values that look like links but lead nowhere.
const PLACEHOLDER_LINKS = new Set([
  "https://meet.google.com/tot-fajr-room",
  "https://meet.google.com/tot-fajr-men-2026",
  "https://meet.google.com/tot-fajr-women-014",
  "https://chat.whatsapp.com/tot-fajr-community",
  "https://chat.whatsapp.com/tot-fajr-men-batch",
  "https://chat.whatsapp.com/tot-fajr-women-batch014",
  "https://drive.google.com",
  "https://drive.google.com/drive/folders/tot-fajr-resources",
]);

/** The URL if it is a real http(s) link, otherwise "" (not set / placeholder / unsafe scheme). */
export function usableLink(url) {
  const u = String(url || "").trim();
  if (!/^https?:\/\/[^\s/]+\.[^\s]+/i.test(u)) return "";
  if (u.includes("...")) return "";
  if (PLACEHOLDER_LINKS.has(u.replace(/\/+$/, "").toLowerCase())) return "";
  if (/drive\.google\.com\/file\/d\/fajr-[a-z-]+-2026(\/|$)/i.test(u)) return "";
  return u;
}
