/** One radio option drawn as a card. Put several in a fieldset; `right` holds a price or a badge. */
export default function Choice({ name, value, checked, onChange, title, sub, right, className = "" }) {
  return (
    <label
      className={`flex min-w-0 cursor-pointer items-center gap-3 rounded-[11px] border px-4 py-3 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand ${
        checked ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-field hover:bg-sunk"
      } ${className}`}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={() => onChange(value)} className="sr-only" />
      <span aria-hidden className={`size-[18px] shrink-0 rounded-full ${checked ? "border-[6px] border-brand bg-surface" : "border-2 border-ink-3"}`} />
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{title}</span>
        {sub && <span className="k-sub block">{sub}</span>}
      </span>
      {right && <span className="font-semibold">{right}</span>}
    </label>
  );
}
