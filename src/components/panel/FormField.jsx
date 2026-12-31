"use client";

import { Field } from "@/components/kit";

/**
 * One labelled control. onChange gets the value, not the event.
 * options: [[value, text], …] makes a select; rows makes a textarea.
 */
export default function FormField({ label, value, onChange, options, rows, hint, error, required, className, type = "text", children, ...rest }) {
  const shared = { value: value ?? "", required, onChange: (e) => onChange(e.target.value), className: "k-inp", ...rest };
  return (
    <Field label={label} hint={hint} error={error} required={required} className={className}>
      {options ? (
        <select {...shared}>
          {options.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
          {children}
        </select>
      ) : rows ? (
        <textarea rows={rows} {...shared} />
      ) : (
        <input type={type} {...shared} />
      )}
    </Field>
  );
}
