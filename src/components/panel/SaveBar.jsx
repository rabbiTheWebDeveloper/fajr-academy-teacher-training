"use client";

import { Btn } from "@/components/kit";

/** Stays at the bottom while there is unsaved work; nothing to save, nothing on screen. */
export default function SaveBar({ show, text, saving, onReset, onSave, saveLabel = "সংরক্ষণ করুন", form }) {
  if (!show) return null;
  return (
    <div role="status" className="sticky bottom-4 z-20 mt-4 flex flex-wrap items-center gap-3 rounded-[14px] bg-[#101e4b] px-5 py-3.5 text-[#fff] max-lg:bottom-20 dark:border dark:border-line">
      <span className="min-w-0 flex-1 basis-40 font-medium">{text}</span>
      <div className="flex gap-2.5 max-sm:w-full max-sm:[&>*]:flex-1">
        {onReset && (
          <Btn v="sky" onClick={onReset} disabled={saving}>
            আগের মতো করুন
          </Btn>
        )}
        <Btn v="gold" type={form ? "submit" : "button"} form={form} onClick={onSave} disabled={saving}>
          {saving ? "সংরক্ষণ হচ্ছে…" : saveLabel}
        </Btn>
      </div>
    </div>
  );
}
