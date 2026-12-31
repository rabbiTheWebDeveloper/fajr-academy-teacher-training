"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import Modal from "@/components/panel/Modal";
import FormField from "@/components/panel/FormField";
import { Btn, Note } from "@/components/kit";
import { BLOOD_GROUPS, QURAN_SKILLS, ENGLISH_SKILLS, fromBnDigits, traineeIdOf } from "../../_shared/format";

/** 01XXXXXXXXX from "+880 1X…", "8801X…", Bengali digits, spaces or dashes. */
function normalizePhone(value) {
  let digits = fromBnDigits(value).replace(/\D/g, "");
  if (digits.startsWith("880")) digits = digits.slice(2);
  return digits;
}

/** [[value, text]] for a select; a legacy stored value stays selectable instead of being replaced silently. */
function choices(options, current, chosen) {
  const list = options.map((o) => [o.value, o.label]);
  if (current && !options.some((o) => o.value === current)) list.push([current, `${current} (আগের তথ্য)`]);
  return chosen ? list : [["", "বেছে নিন"], ...list];
}

/**
 * Edits the signed-in trainee's own profile through PATCH /api/tot/profile.
 * The server identifies the user from the session; no email / tran_id is sent.
 */
export default function ProfileModal({ user, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    phone: user.phone || "",
    emergencyContactNumber: user.emergencyContactNumber || "",
    bloodGroup: user.bloodGroup || "",
    quranSkill: user.quranSkill || "",
    englishSkill: user.englishSkill || "",
    hasLaptop: user.hasLaptop === "no" ? "no" : "yes",
    education: user.education || "",
    bio: user.bio || "",
  }));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null); // { message, login }

  const field = (key) => ({ value: form[key], onChange: (v) => setForm((f) => ({ ...f, [key]: v })), disabled: saving });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setError(null);

    const body = {
      emergencyContactNumber: fromBnDigits(form.emergencyContactNumber).trim(),
      bloodGroup: form.bloodGroup,
      quranSkill: form.quranSkill,
      englishSkill: form.englishSkill,
      hasLaptop: form.hasLaptop,
      education: form.education.trim(),
      bio: form.bio.trim(),
    };

    if (form.phone.trim() || user.phone) {
      const phone = normalizePhone(form.phone);
      if (!/^01[3-9]\d{8}$/.test(phone)) {
        setError({ message: "সঠিক ১১ ডিজিটের বাংলাদেশি মোবাইল নম্বর দিন (যেমন: 01XXXXXXXXX)।" });
        return;
      }
      body.phone = phone;
    }
    if (body.emergencyContactNumber && !/^\+?[\d\s-]{7,20}$/.test(body.emergencyContactNumber)) {
      setError({ message: "জরুরি যোগাযোগ নম্বরটি সঠিক নয়। শুধু সংখ্যা ব্যবহার করুন।" });
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/tot/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json().catch(() => null);

      if (res.status === 401) {
        setError({ message: json?.message || "আপনার সেশনের মেয়াদ শেষ হয়ে গেছে। অনুগ্রহ করে আবার লগইন করুন।", login: true });
        return;
      }
      if (!res.ok || !json?.success) {
        setError({ message: json?.message || "প্রোফাইল আপডেট করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।" });
        return;
      }
      onSaved(json.trainee || {}, json.message || "প্রোফাইল সফলভাবে আপডেট হয়েছে!");
    } catch {
      setError({ message: "সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।" });
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (!saving) onClose();
  };

  return (
    <Modal
      title="আমার প্রোফাইল"
      sub={[user.fullName, traineeIdOf(user), user.email].filter(Boolean).join(", ")}
      onClose={close}
      width="max-w-xl"
      footer={
        <>
          <Btn onClick={close} disabled={saving}>
            বাতিল
          </Btn>
          <Btn v="p" type="submit" form="profile-form" disabled={saving}>
            {saving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
          </Btn>
        </>
      }
    >
      <form id="profile-form" onSubmit={handleSubmit} noValidate className="grid gap-x-4 gap-y-4 sm:grid-cols-2">
        <FormField label="মোবাইল নম্বর" type="tel" inputMode="tel" autoComplete="tel" placeholder="01XXXXXXXXX" {...field("phone")} />
        <FormField label="জরুরি যোগাযোগের নম্বর" type="tel" inputMode="tel" placeholder="না দিলেও চলবে" {...field("emergencyContactNumber")} />
        <FormField label="রক্তের গ্রুপ" options={[["", "বেছে নিন"], ...BLOOD_GROUPS.map((g) => [g, g])]} {...field("bloodGroup")} />
        <FormField label="নিজের ল্যাপটপ বা কম্পিউটার" options={[["yes", "আছে"], ["no", "নেই, সহায়তা লাগবে"]]} {...field("hasLaptop")} />
        <FormField label="কুরআন তিলাওয়াত" className="sm:col-span-2" options={choices(QURAN_SKILLS, user.quranSkill, form.quranSkill)} {...field("quranSkill")} />
        <FormField label="ইংরেজিতে কথা বলা" className="sm:col-span-2" options={choices(ENGLISH_SKILLS, user.englishSkill, form.englishSkill)} {...field("englishSkill")} />
        <FormField label="শিক্ষাগত যোগ্যতা" className="sm:col-span-2" maxLength={120} placeholder="যেমন: দাওরায়ে হাদীস, ফাজিল, অনার্স" {...field("education")} />
        <FormField label="পড়ানোর অভিজ্ঞতা" className="sm:col-span-2" rows={3} maxLength={1000} placeholder="অনলাইনে বা মাদ্রাসায় কোথায়, কত দিন পড়িয়েছেন" {...field("bio")} />
        {error && (
          <Note tone="r" icon={AlertCircle} role="alert" className="sm:col-span-2">
            {error.message}{" "}
            {error.login && (
              <Link href="/login" className="font-semibold underline">
                লগইন করুন
              </Link>
            )}
          </Note>
        )}
      </form>
    </Modal>
  );
}
