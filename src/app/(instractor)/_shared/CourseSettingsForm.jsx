'use client';

import { useState } from "react";
import FormField from "@/components/panel/FormField";
import { Btn } from "@/components/kit";
import { apiFetch } from "./api";
import { FlashMessage, useFlash } from "./Flash";
import { isHttpsUrl } from "./utils";

const FIELD_META = {
  meetLink: { label: "Google Meet বা Zoom", placeholder: "https://meet.google.com/…", type: "url", link: true, hint: "ক্লাসের নিজের লিংক না থাকলে এই লিংক দেখানো হয়।" },
  whatsappLink: { label: "WhatsApp গ্রুপ", placeholder: "https://chat.whatsapp.com/…", type: "url", link: true },
  routine: { label: "ক্লাস রুটিন", placeholder: "রবিবার ও বৃহস্পতিবার, রাত ৮:০০", type: "text" },
  orientationDate: { label: "ওরিয়েন্টেশনের তারিখ", placeholder: "২০ সেপ্টেম্বর ২০২৬", type: "text" },
  orientationTime: { label: "ওরিয়েন্টেশনের সময়", placeholder: "রাত ৮:০০ – ৯:৩০", type: "text" },
};

/**
 * Controlled editor for a course's class logistics (PATCH /api/instructor/courses).
 * Mount with key={course.courseId} so switching batches never saves another batch's values.
 */
export default function CourseSettingsForm({
  course,
  fields = ["meetLink", "whatsappLink", "routine", "orientationDate", "orientationTime"],
  onSaved,
  onCancel,
  submitLabel = "সংরক্ষণ করুন",
}) {
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f, course?.[f] ?? ""])));
  const [isSaving, setIsSaving] = useState(false);
  const { flash, show, clear } = useFlash();

  if (!course) return null;

  const changed = fields.filter((f) => String(values[f] ?? "").trim() !== String(course[f] ?? "").trim());

  const handleSubmit = async (e) => {
    e.preventDefault();
    clear();
    if (changed.length === 0) {
      show("error", "কোনো পরিবর্তন করা হয়নি।");
      return;
    }
    for (const f of changed) {
      const v = String(values[f] ?? "").trim();
      if (FIELD_META[f]?.link && v !== "" && !isHttpsUrl(v)) {
        show("error", `${FIELD_META[f].label} অবশ্যই https:// দিয়ে শুরু হতে হবে (মুছে ফেলতে ঘরটি খালি রাখুন)।`);
        return;
      }
    }

    setIsSaving(true);
    try {
      const body = { courseId: course.courseId };
      for (const f of changed) body[f] = String(values[f] ?? "").trim();
      const data = await apiFetch("/api/instructor/courses", { method: "PATCH", body });
      show("success", data.message || "সফলভাবে আপডেট করা হয়েছে!");
      if (data.course) {
        setValues(Object.fromEntries(fields.map((f) => [f, data.course[f] ?? ""])));
        onSaved?.(data.course);
      }
    } catch (err) {
      show("error", err.message || "আপডেট ব্যর্থ হয়েছে");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className={`grid gap-4 ${fields.length > 2 ? "sm:grid-cols-2" : ""}`}>
        {fields.map((f) => {
          const { label, hint, type, placeholder, link } = FIELD_META[f];
          return (
            <FormField
              key={f}
              label={label}
              hint={hint}
              type={type}
              placeholder={placeholder}
              className={fields.length > 2 && (link || f === "routine") ? "sm:col-span-2" : ""}
              value={values[f]}
              onChange={(v) => setValues((old) => ({ ...old, [f]: v }))}
            />
          );
        })}
      </div>
      <FlashMessage flash={flash} onClose={clear} className="mt-4" />
      <div className={`mt-4 flex gap-2.5 ${onCancel ? "justify-end" : ""}`}>
        {onCancel && <Btn onClick={onCancel}>বাতিল</Btn>}
        <Btn v={onCancel ? "p" : undefined} type="submit" disabled={isSaving || changed.length === 0}>
          {isSaving ? "সংরক্ষণ হচ্ছে…" : submitLabel}
        </Btn>
      </div>
    </form>
  );
}
