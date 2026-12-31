"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Field } from "@/components/kit";

/** Password box with a show / hide button. onChange gets the value. */
export default function PasswordField({ label, hint, error, value, onChange, required, className, icon: Icon, ...rest }) {
  const [shown, setShown] = useState(false);
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      <span className="relative block">
        {Icon && <Icon className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-ink-3" />}
        <input type={shown ? "text" : "password"} value={value} required={required} onChange={(e) => onChange(e.target.value)} className={`k-inp !pr-12 ${Icon ? "!pl-11" : ""}`} {...rest} />
        <button
          type="button"
          onClick={() => setShown((v) => !v)}
          aria-label={shown ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
          aria-pressed={shown}
          className="absolute right-1 top-1/2 flex size-10 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-ink-3 hover:text-ink"
        >
          {shown ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
        </button>
      </span>
    </Field>
  );
}
