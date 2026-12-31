/** Session date/time text as stored on a course module, from the values of date and time inputs. */
import { longDate } from "@/lib/horizon";
import { parseSchedule } from "@/app/(tot)/_shared/schedule";

const DHAKA = 6 * 60 * 60 * 1000;
const noonOf = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 6) : null;
};

/** 2026-09-24 → "24 September 2026, Thursday" */
export function sessionDateText(iso) {
  const at = noonOf(iso);
  if (at == null) return "";
  const part = (o) => new Date(at).toLocaleDateString("en-US", { ...o, timeZone: "UTC" });
  return `${iso.slice(8)} ${part({ month: "long" })} ${iso.slice(0, 4)}, ${part({ weekday: "long" })}`;
}

/** 2026-09-24 → "২৪ সেপ্টেম্বর ২০২৬ (বৃহস্পতিবার)" */
export function liveDateText(iso) {
  const at = noonOf(iso);
  if (at == null) return "";
  const [day, date] = longDate(at).split(", ");
  return `${date} (${day})`;
}

/** 20:00, 21:30 → "8:00 PM - 9:30 PM" */
export function sessionTimeText(start, end) {
  const one = (hhmm) => {
    const m = /^(\d{2}):(\d{2})$/.exec(hhmm || "");
    if (!m) return "";
    const h = Number(m[1]);
    return `${h % 12 || 12}:${m[2]} ${h >= 12 ? "PM" : "AM"}`;
  };
  const from = one(start);
  const to = one(end);
  return from && to ? `${from} - ${to}` : from;
}

/** The stored text of a module → { date, start, end } for the inputs ("" when it can't be read). */
export function sessionInputs(module) {
  const when = parseSchedule(module?.sessionDate || module?.liveDate, module?.sessionTime);
  if (!when) return { date: "", start: "", end: "" };
  const iso = (ms) => new Date(ms + DHAKA).toISOString();
  return {
    date: iso(when.at).slice(0, 10),
    start: when.hasTime ? iso(when.at).slice(11, 16) : "",
    end: when.endAt ? iso(when.endAt).slice(11, 16) : "",
  };
}
