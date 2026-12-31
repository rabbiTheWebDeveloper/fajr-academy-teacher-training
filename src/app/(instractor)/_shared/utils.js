/**
 * Client-safe helpers shared by the instructor panel (no server / mongoose imports).
 * Grade thresholds MUST mirror calculateGradeAndStatus in src/model/evaluation-model.js.
 */

export const SCORE_KEYS = ["makhrajTajweed", "childPsychologyPedagogy", "digitalClassroomTools", "microTeachingDemo"];

export const SCORE_CRITERIA = [
  { key: "makhrajTajweed", name: "মাখরাজ ও তাজবীদ", desc: "১৭টি মাখরাজ ও সিফাতের সঠিক প্রয়োগ" },
  { key: "childPsychologyPedagogy", name: "শিশুর মন বোঝা ও পাঠদান", desc: "মনোযোগ ধরে রাখা ও ভয়ভীতিহীন পরিবেশ" },
  { key: "digitalClassroomTools", name: "ডিজিটাল ক্লাসরুম", desc: "Zoom, Google Meet, ডিজিটাল পেন ও স্ক্রিন শেয়ার" },
  { key: "microTeachingDemo", name: "মাইক্রো-টিচিং ডেমো", desc: "লাইভ ডেমো, কণ্ঠের ওঠানামা ও আত্মবিশ্বাস" },
];

export const EMPTY_SCORES = Object.freeze({
  makhrajTajweed: 0,
  childPsychologyPedagogy: 0,
  digitalClassroomTools: 0,
  microTeachingDemo: 0,
});

export const clampScore = (v) => Math.min(Math.max(Math.round(Number(v) || 0), 0), 25);

/** Existing scores (0 stays 0 — never `|| 20`), else all zeros. */
export function scoresFrom(evaluation) {
  const s = evaluation?.scores || {};
  return Object.fromEntries(SCORE_KEYS.map((k) => [k, clampScore(s[k] ?? 0)]));
}

export const totalOf = (scores) => SCORE_KEYS.reduce((sum, k) => sum + clampScore(scores?.[k]), 0);

export const GRADES = ["A+", "A", "B+", "B", "C", "F"];

/** Same thresholds as calculateGradeAndStatus (server is still the authority). */
export function gradeFor(total) {
  let grade = "F";
  let status = "retake-needed";
  if (total >= 85) {
    grade = "A+";
    status = "hired";
  } else if (total >= 75) {
    grade = "A";
    status = "certified";
  } else if (total >= 65) {
    grade = "B+";
    status = "certified";
  } else if (total >= 50) {
    grade = "B";
    status = "in-review";
  } else if (total >= 40) {
    grade = "C";
    status = "retake-needed";
  }
  return { grade, status };
}

/** Bengali digits for numbers shown inside Bengali sentences. */
export function bn(value) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
}

/** Batch / course code for a user track ("TOT-WOMEN" → "TOT-WOMEN-014"). Mirrors courseIdForTrack. */
export const batchForTrack = (track) => (/WOMEN/i.test(track || "") ? "TOT-WOMEN-014" : "TOT-MEN");

export function trackLabel(track) {
  if (track === "TOT-MEN") return "TOT MEN";
  if (track === "TOT-WOMEN-014") return "TOT WOMEN (014)";
  if (track === "TOT-WOMEN") return "TOT WOMEN";
  return track || "ব্যাচ নির্ধারিত নয়";
}

export function formatDate(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  // Fixed time zone so the server render and the browser hydrate to the same text.
  return d.toLocaleDateString("bn-BD", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Dhaka" });
}

export const isHttpsUrl = (v) => /^https:\/\/[^\s]+$/i.test(String(v || "").trim());

export function roleLabel(role) {
  if (role === "super-admin") return "SUPER ADMIN";
  if (role === "admin") return "ADMIN";
  if (role === "instructor") return "INSTRUCTOR";
  return (role || "").toUpperCase();
}
