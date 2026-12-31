"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { AlertCircle, ArrowLeft, Clock } from "lucide-react";
import { Btn, Note, bn, taka } from "@/components/kit";
import Choice from "@/components/kit/Choice";
import PasswordField from "@/components/kit/PasswordField";
import FormField from "@/components/panel/FormField";
import { SELECT_TRACK_EVENT, admissionState } from "./admission";
import { shortDate } from "./course-dates";

const GATEWAY_ERRORS = {
  cancelled: "পেমেন্ট বাতিল করা হয়েছে। কোনো টাকা কাটা হয়নি, অ্যাকাউন্টও তৈরি হয়নি। চাইলে আবার চেষ্টা করুন।",
  failed: "পেমেন্ট হয়নি, তাই অ্যাকাউন্টও তৈরি হয়নি। তথ্য দেখে আবার চেষ্টা করুন।",
  error: "পেমেন্টে সমস্যা হয়েছে। একটু পরে আবার চেষ্টা করুন।",
};
const GATEWAY_VERIFYING = "আপনার পেমেন্ট যাচাই হচ্ছে। টাকা কেটে থাকলে কয়েক মিনিটের মধ্যে অ্যাকাউন্ট চালু হবে। তখন ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।";
const CLOSED = "এখন ভর্তি বন্ধ আছে। পরের ব্যাচের খবর পেতে মেসেঞ্জারে যোগাযোগ করুন।";

const TRACKS = {
  men: { code: "TOT-MEN", gender: "male", label: "পুরুষ ব্যাচ", short: "পুরুষ", match: (c) => c.track === "men" || c.courseId === "TOT-MEN" },
  women: { code: "TOT-WOMEN-014", gender: "female", label: "নারী ব্যাচ ০১৪", short: "নারী ০১৪", match: (c) => c.track === "women" || c.courseId?.includes("WOMEN") },
};

const LAPTOP = [
  ["yes", "হ্যাঁ, নিজের আছে"],
  ["no", "না, একাডেমির সহায়তা চাই"],
];
const QURAN = [
  ["fluent", "শুদ্ধ ও সুন্দরভাবে পারি"],
  ["tajweed", "তাজবীদ ও মাখরাজসহ পারি"],
  ["hafez", "আমি হাফেজ"],
  ["basic", "মাঝারি, আরও শিখতে চাই"],
];
const ENGLISH = [
  ["basic", "বেসিক জানি ও বুঝি"],
  ["good", "সহজে কথা বলতে পারি"],
  ["fluent", "ফ্লুয়েন্ট, বিদেশি শিক্ষার্থী পড়াতে পারি"],
];

/** Field name → what is wrong with it. */
function problems(track, form) {
  const out = {};
  if (!track) out.track = "আগে ব্যাচ বেছে নিন";
  if (!form.fullName.trim()) out.fullName = "আপনার পূর্ণ নাম লিখুন";
  if (form.phone.replace(/[^0-9]/g, "").length < 11) out.phone = "১১ সংখ্যার মোবাইল নম্বর দিন, যেমন 01712345678";
  if (!form.email.includes("@")) out.email = "সঠিক ইমেইল দিন";
  if (form.password.trim().length < 6) out.password = "কমপক্ষে ৬ অক্ষরের পাসওয়ার্ড দিন";
  return out;
}

/**
 * The admission form. It creates nothing by itself: the server opens the SSLCommerz page and the
 * account is made after the payment is verified.
 *
 * steps: ask in two short steps (campaign page) and not on one page.
 */
export default function RegistrationForm({ courses: initialCourses = [], settings: initialSettings = {}, steps = false }) {
  const [courses, setCourses] = useState(initialCourses);
  const [settings, setSettings] = useState(initialSettings);
  const [now, setNow] = useState(null);
  const [track, setTrack] = useState(null); // never pre-selected: the visitor picks the batch
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", password: "", education: "", hasLaptop: "yes", quranSkill: "fluent", englishSkill: "basic" });
  const [step, setStep] = useState(1);
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState("");
  const [alreadyPaid, setAlreadyPaid] = useState(false);
  const [sending, setSending] = useState(false);
  const formRef = useRef(null);

  // Back from the gateway: ?payment=failed | cancelled | error | verifying
  const payment = useSearchParams().get("payment");
  const [noticeOpen, setNoticeOpen] = useState(true);
  const errorText = message || (noticeOpen ? GATEWAY_ERRORS[payment] || "" : "");

  // The page renders without the database too; ask once more from the browser then.
  useEffect(() => {
    if (!initialCourses.length) {
      fetch("/api/courses")
        .then((r) => r.json())
        .then((d) => d.success && d.courses?.length > 0 && setCourses(d.courses))
        .catch(() => {});
    }
    if (!Object.keys(initialSettings).length) {
      fetch("/api/settings")
        .then((r) => r.json())
        .then((d) => d.success && d.settings && setSettings(d.settings))
        .catch(() => {});
    }
  }, [initialCourses, initialSettings]);

  // Admission can close while the page is open.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const id = setInterval(tick, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, []);

  // "পুরুষ ব্যাচে ভর্তি হোন" elsewhere on the page picks the batch and brings the form into view.
  useEffect(() => {
    const onSelect = (e) => {
      if (!TRACKS[e.detail?.track]) return;
      setTrack(e.detail.track);
      setErrors((old) => ({ ...old, track: "" }));
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener(SELECT_TRACK_EVENT, onSelect);
    return () => window.removeEventListener(SELECT_TRACK_EVENT, onSelect);
  }, []);

  const manuallyClosed = settings.registrationOpen === false || settings.admissionStatus === "closed";
  const admission = now ? admissionState(settings, now) : { closed: manuallyClosed, closedReason: "", mode: settings.admissionStatus };
  const courseOf = (key) => courses.find(TRACKS[key].match);
  const defaultFee = settings.coursePrice || 1000;
  const fee = (track && courseOf(track)?.fee) || defaultFee;

  const field = useCallback(
    (name) => ({
      name,
      value: form[name],
      error: errors[name],
      "aria-invalid": errors[name] ? true : undefined,
      onChange: (value) => {
        setForm((old) => ({ ...old, [name]: value }));
        setErrors((old) => (old[name] ? { ...old, [name]: "" } : old));
      },
    }),
    [form, errors]
  );

  const check = () => {
    const found = problems(track, form);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) formRef.current?.querySelector(`[name="${first}"]`)?.focus();
    return !first;
  };

  const submit = async (e) => {
    e.preventDefault();
    setMessage("");
    setNoticeOpen(false);
    setAlreadyPaid(false);
    if (admission.closed) return setMessage(admission.closedReason || CLOSED);
    if (!check()) return undefined;
    if (steps && step === 1) return setStep(2);

    setSending(true);
    try {
      const res = await fetch("/api/payment/sslcommerz/init", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName: form.fullName.trim(),
          email: form.email.trim(),
          phone: form.phone.trim(),
          password: form.password.trim(),
          gender: TRACKS[track].gender,
          track: TRACKS[track].code,
          hasLaptop: form.hasLaptop,
          quranSkill: form.quranSkill,
          englishSkill: form.englishSkill,
          education: form.education.trim(),
        }),
      });
      const data = await res.json();
      if (data.success && data.gatewayUrl) {
        window.location.href = data.gatewayUrl;
        return undefined; // keep the button busy until the payment page opens
      }
      setAlreadyPaid(Boolean(data.alreadyPaid));
      setMessage(data.message || "পেমেন্ট পেজ খোলা যায়নি। আবার চেষ্টা করুন বা মেসেঞ্জারে জানান।");
    } catch {
      setMessage("সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    }
    return setSending(false);
  };

  const pick = (key) => {
    setTrack(key);
    setErrors((old) => ({ ...old, track: "" }));
  };

  const about = (!steps || step === 1) && (
    <>
      <fieldset>
        <legend className="k-lab">ব্যাচ</legend>
        <div className={`grid gap-3 ${steps ? "grid-cols-2" : "sm:grid-cols-2"}`}>
          {Object.entries(TRACKS).map(([key, t]) => (
            <Choice
              key={key}
              name="track"
              value={key}
              checked={track === key}
              onChange={pick}
              title={steps ? t.short : t.label}
              sub={!steps && courseOf(key)?.orientationDate ? `শুরু ${shortDate(courseOf(key).orientationDate)}` : ""}
            />
          ))}
        </div>
        {errors.track && <p className="k-hint !text-bad">{errors.track}</p>}
      </fieldset>
      <div className={`grid gap-4 ${steps ? "" : "sm:grid-cols-2"}`}>
        <FormField label="পূর্ণ নাম" placeholder="সনদে যেভাবে লেখা হবে" autoComplete="name" enterKeyHint="next" {...field("fullName")} />
        <FormField label="মোবাইল নম্বর" type="tel" inputMode="tel" placeholder="01XXXXXXXXX" autoComplete="tel" enterKeyHint="next" hint={steps ? "" : "WhatsApp আছে এমন নম্বর দিন"} {...field("phone")} />
        <FormField
          label="ইমেইল"
          type="email"
          inputMode="email"
          placeholder="example@domain.com"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="next"
          {...field("email")}
        />
        <PasswordField label="পাসওয়ার্ড" placeholder="কমপক্ষে ৬ অক্ষর" autoComplete="new-password" hint={steps ? "" : "পরে এই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করবেন"} {...field("password")} />
      </div>
    </>
  );

  const skills = (!steps || step === 2) && (
    <div className={`grid gap-4 ${steps ? "" : "sm:grid-cols-2"}`}>
      <FormField label="শিক্ষাগত যোগ্যতা" placeholder="যেমন: এইচএসসি, আলিম, দাওরা" autoFocus={steps} {...field("education")} />
      <FormField label="ল্যাপটপ আছে?" options={LAPTOP} {...field("hasLaptop")} />
      <FormField label="কুরআন তিলাওয়াত" options={QURAN} {...field("quranSkill")} />
      <FormField label="ইংরেজি" options={ENGLISH} {...field("englishSkill")} />
    </div>
  );

  return (
    <form ref={formRef} id="reg-form" onSubmit={submit} noValidate className={`k-card scroll-mt-24 space-y-4 ${steps ? "p-5 sm:p-7" : "p-5 sm:p-8"}`}>
      {steps && (
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-[1.375rem] font-bold sm:text-[1.5625rem]">ভর্তি হোন</h2>
          <p className="whitespace-nowrap">
            {Number(settings.regularCoursePrice) > fee && <s className="mr-2 text-ink-3">{taka(settings.regularCoursePrice)}</s>}
            <b className="text-[1.375rem] font-bold sm:text-[1.5625rem]">{taka(fee)}</b>
          </p>
        </div>
      )}
      {steps && step === 2 && (
        <button type="button" onClick={() => setStep(1)} className="flex cursor-pointer items-center gap-1.5 font-semibold text-brand hover:underline">
          <ArrowLeft aria-hidden className="size-[18px]" /> {form.fullName.trim()}, {TRACKS[track].label}
        </button>
      )}

      {admission.closed && !message && (
        <Note tone="a" icon={Clock} title="ভর্তি বন্ধ">
          {admission.closedReason || CLOSED}
        </Note>
      )}
      {!admission.closed && admission.mode === "waitlist" && (
        <Note tone="a" icon={Clock} title="অপেক্ষমাণ তালিকা চলছে">
          আসন খালি হলে আমরা যোগাযোগ করব।
        </Note>
      )}
      {noticeOpen && payment === "verifying" && (
        <Note tone="b" icon={Clock} role="status">
          {GATEWAY_VERIFYING}
        </Note>
      )}
      {errorText && (
        <Note tone="r" icon={AlertCircle} role="alert">
          {errorText}
          {alreadyPaid && (
            <Btn v="p" size="sm" href="/login" className="mt-2.5">
              লগইন করুন
            </Btn>
          )}
        </Note>
      )}

      {about}
      {skills}

      <div className="pt-1">
        <Btn v="gold" size="lg" type="submit" disabled={sending || admission.closed} className="w-full">
          {admission.closed ? "ভর্তি বন্ধ আছে" : sending ? "পেমেন্ট পেজ খুলছে…" : steps && step === 1 ? "পরের ধাপ" : `${taka(fee)} পেমেন্ট করতে এগিয়ে যান`}
        </Btn>
        <p className="k-hint mt-2.5 text-center">
          {steps && step === 1 ? `এরপর শিক্ষা ও দক্ষতার ${bn(4)}টি ছোট প্রশ্ন, তারপর পেমেন্ট` : "SSLCommerz-এর নিরাপদ পেজে পেমেন্ট হবে"}
        </p>
      </div>
    </form>
  );
}
