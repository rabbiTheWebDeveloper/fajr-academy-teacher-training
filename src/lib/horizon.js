/**
 * Turns a course into the stops of the <Horizon> sky and finds what happens next.
 * Pure (no database / browser), so pages and client components can both use it.
 */
import { displaySessionDate, moduleSchedule, sessionState } from "@/app/(tot)/_shared/schedule";
import { dayPart, fromBnDigits, toBn } from "@/app/(tot)/_shared/format";

const MONTHS = ["জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন", "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর"];
const DAYS = ["রবিবার", "সোমবার", "মঙ্গলবার", "বুধবার", "বৃহস্পতিবার", "শুক্রবার", "শনিবার"];
const DHAKA = 6 * 60 * 60 * 1000;
const local = (ms) => new Date(ms + DHAKA);
const dayNumber = (ms) => Math.floor((ms + DHAKA) / 86400000);

/** ২৪ সেপ্টেম্বর */
export const dayMonth = (ms) => `${toBn(local(ms).getUTCDate())} ${MONTHS[local(ms).getUTCMonth()]}`;
/** বৃহস্পতিবার, ২৪ সেপ্টেম্বর ২০২৬ */
export const longDate = (ms) => `${DAYS[local(ms).getUTCDay()]}, ${dayMonth(ms)} ${toBn(local(ms).getUTCFullYear())}`;

/** বৃহস্পতিবার */
export const weekday = (ms) => DAYS[local(ms).getUTCDay()];
/** সেপ্টেম্বর ২০২৬ */
export const monthYear = (ms) => `${MONTHS[local(ms).getUTCMonth()]} ${toBn(local(ms).getUTCFullYear())}`;
/** রাত ৮:০০ – ৯:৩০ */
export const clockRange = (when) => (!when?.hasTime ? "" : when.endAt ? `${clock(when.at)} – ${clock(when.endAt).split(" ").pop()}` : clock(when.at));

/** রাতে / সকালে … — "আজ রাতে" */
export const dayPartIn = (ms) => `${dayPart(local(ms).getUTCHours())}ে`.replace("সন্ধ্যাে", "সন্ধ্যায়");

/** রাত ৮:০০ */
export function clock(ms) {
  const d = local(ms);
  const h = d.getUTCHours();
  return `${dayPart(h)} ${toBn(h % 12 || 12)}:${toBn(String(d.getUTCMinutes()).padStart(2, "0"))}`;
}

/** আজ / আগামীকাল / গতকাল / ২৪ সেপ্টেম্বর */
export function relDay(ms, now) {
  const diff = dayNumber(ms) - dayNumber(now);
  if (diff === 0) return "আজ";
  if (diff === 1) return "আগামীকাল";
  if (diff === -1) return "গতকাল";
  return dayMonth(ms);
}

/** ২৪ সেপ্টেম্বর, রাত ৮:০০ — the year is added when it is not the current one (Dhaka time). */
export function dateTime(value, { time = true } = {}) {
  const ms = value ? new Date(value).getTime() : NaN;
  if (!Number.isFinite(ms)) return "";
  const year = local(ms).getUTCFullYear();
  const day = year === local(Date.now()).getUTCFullYear() ? dayMonth(ms) : `${dayMonth(ms)} ${toBn(year)}`;
  return time ? `${day}, ${clock(ms)}` : day;
}

/** ২ ঘণ্টা ১৪ মিনিট — time left until a class. */
export function untilText(ms) {
  const min = Math.max(1, Math.ceil(ms / 60000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d) return `${toBn(d)} দিন${h ? ` ${toBn(h)} ঘণ্টা` : ""}`;
  return [h && `${toBn(h)} ঘণ্টা`, m && `${toBn(m)} মিনিট`].filter(Boolean).join(" ");
}

/** ৩১ মিনিট আগে, ২ ঘণ্টা আগে, গতকাল, ২০ সেপ্টেম্বর */
export function ago(value, now) {
  const ms = new Date(value).getTime();
  if (!Number.isFinite(ms)) return "";
  const min = Math.floor((now - ms) / 60000);
  if (min < 1) return "এইমাত্র";
  if (min < 60) return `${toBn(min)} মিনিট আগে`;
  if (dayNumber(ms) === dayNumber(now)) return `${toBn(Math.floor(min / 60))} ঘণ্টা আগে`;
  return relDay(ms, now);
}

/** সেশন ০২ — from "SESSION 02", "SESSION ORIENTATION", "SESSION FINAL" or the module number. */
export function sessionName(module, index = 0, total = 0) {
  const badge = String(module?.sessionBadge || "").toUpperCase();
  if (badge.includes("ORIENTATION")) return "ওরিয়েন্টেশন";
  if (badge.includes("FINAL")) return "ফাইনাল";
  const digits = fromBnDigits(badge).match(/\d+/);
  const n = digits ? Number(digits[0]) : Number(module?.moduleNo) || index + 1;
  if (!digits && total > 1 && index === total - 1 && /সনদ|ফাইনাল|final/i.test(module?.title || "")) return "ফাইনাল";
  return `সেশন ${toBn(String(n).padStart(2, "0"))}`;
}

/**
 * { stops, progress, next, sessions } for a course at time `now`.
 * The sun stands on the next (or running) session; after the last one it stands at the end.
 * `next` = { module, name, state, when, meetLink } or null when every session is over / undated.
 */
export function courseHorizon(course, now) {
  const list = moduleSchedule(course).filter((e) => e.statusOverride !== "cancelled");
  const total = list.length;
  const sessions = list.map((e, i) => ({
    key: e.key,
    module: e.module,
    name: sessionName(e.module, i, total),
    when: e.when,
    state: sessionState(e.when, now, e.statusOverride),
    meetLink: e.meetLink,
    recordingUrl: e.recordingUrl,
    dateText: e.when ? relDay(e.when.at, now) : displaySessionDate(e.module),
  }));
  let index = sessions.findIndex((s) => s.state === "live");
  if (index < 0) index = sessions.findIndex((s) => s.state === "upcoming");
  if (index < 0) index = sessions.findIndex((s) => s.state !== "held");
  const done = index < 0;
  const next = done ? null : sessions[index];
  return {
    sessions,
    next,
    progress: total < 2 ? (done ? 1 : 0) : (done ? total - 1 : index) / (total - 1),
    stops: sessions.map((s, i) => {
      const isNext = !done && i === index;
      const day = s.dateText;
      return {
        title: s.name,
        short: s.name === "ওরিয়েন্টেশন" ? "শুরু" : s.name.replace("সেশন ", ""),
        sub: s.state === "live" ? "এখন চলছে" : isNext && s.when?.hasTime && day === "আজ" ? `আজ ${clock(s.when.at)}` : day,
        shortSub: isNext ? (s.state === "live" ? "চলছে" : day) : "",
      };
    }),
  };
}

const ORDINALS = ["১ম", "২য়", "৩য়", "৪র্থ", "৫ম", "৬ষ্ঠ", "৭ম", "৮ম", "৯ম", "১০ম"];
/** ২য়, ৪র্থ … ১১তম */
export const ordinal = (n) => ORDINALS[n - 1] || `${toBn(n)}তম`;

/** Every session of a course (cancelled ones too) with its name and state, and the running / next one. */
export function courseSessions(course, now) {
  const sessions = moduleSchedule(course).map((e, i, all) => ({
    ...e,
    name: sessionName(e.module, i, all.length),
    state: sessionState(e.when, now, e.statusOverride),
  }));
  const current = sessions.find((s) => s.state === "live") || sessions.find((s) => s.state === "upcoming") || null;
  return { sessions, current, held: sessions.filter((s) => s.state === "held").length };
}
