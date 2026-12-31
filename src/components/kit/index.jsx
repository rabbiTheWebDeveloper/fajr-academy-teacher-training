/** Building blocks of the Fajr design kit (styles in kit.css). Safe in server and client components. */
import Link from "next/link";
import { Search } from "lucide-react";

const cx = (...parts) => parts.filter(Boolean).join(" ");

const BN = "০১২৩৪৫৬৭৮৯";
/** 2026 → ২০২৬. Phone numbers, emails and transaction ids stay Latin so they can be copied. */
export const bn = (value) => String(value ?? "").replace(/[0-9]/g, (d) => BN[d]);

/** ৳১,০০০ */
export function taka(amount, currency = "BDT") {
  const n = bn((Number(amount) || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 }));
  return !currency || currency === "BDT" ? `৳${n}` : `${n} ${currency}`;
}

/** variant: p (primary) | gold | q (quiet) | d (danger, outline) | dd (danger, solid) | sky (on the dawn sky) — size: sm | lg | ic */
export function Btn({ v, size, icon: Icon, href, className, children, spin, external, ...rest }) {
  const cls = cx("k-btn", v, size, className);
  const body = (
    <>
      {Icon && <Icon aria-hidden className={spin ? "animate-spin" : undefined} />}
      {children}
    </>
  );
  if (href) {
    if (external || /^(https?:|tel:|mailto:)/.test(href)) {
      const newTab = external || /^https?:/.test(href);
      return (
        <a href={href} className={cls} {...(newTab ? { target: "_blank", rel: "noopener noreferrer" } : {})} {...rest}>
          {body}
        </a>
      );
    }
    return (
      <Link href={href} className={cls} {...rest}>
        {body}
      </Link>
    );
  }
  return (
    <button type="button" className={cls} {...rest}>
      {body}
    </button>
  );
}

/** tone: g (good) | a (waiting) | r (problem) | b (info) | none */
export function Chip({ tone, icon: Icon, className, children }) {
  return (
    <span className={cx("k-chip", tone, className)}>
      {Icon && <Icon aria-hidden strokeWidth={2.2} />}
      {children}
    </span>
  );
}

/** First Bengali cluster ("সু") or Latin letter of a name; Sheikh/Md-style titles are skipped. */
export function initialOf(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  const word = words.find((w) => !/^(মো|মোঃ|মোছাঃ|মোসাঃ|ড|md|mst|dr|mr|mrs)[.:।]?$/i.test(w)) || words[0] || "";
  const m = word.match(/^[\u0980-\u09ff][\u09be-\u09cc]?/);
  return m ? m[0] : word.charAt(0).toUpperCase() || "?";
}

export function Avatar({ name, src, size = 36, className }) {
  return (
    <span className={cx("k-av", className)} style={{ width: size, height: size, fontSize: Math.round(size * 0.42) }} aria-hidden>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src ? <img src={src} alt="" /> : initialOf(name)}
    </span>
  );
}

/** Avatar + name + one line underneath. */
export function Who({ name, sub, src, size, className }) {
  return (
    <div className={cx("flex min-w-0 items-center gap-3", className)}>
      <Avatar name={name} src={src} size={size} />
      <div className="min-w-0">
        <div className="truncate font-semibold">{name || "—"}</div>
        {sub != null && <div className="k-meta truncate">{sub}</div>}
      </div>
    </div>
  );
}

/** items: [{ id, label, count? }] */
export function Tabs({ items, value, onChange, className, label }) {
  return (
    <div role="tablist" aria-label={label} className={cx("k-tabs", className)}>
      {items.map((t) => (
        <button key={t.id} type="button" role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)} className={cx("k-tab", value === t.id && "on")}>
          {t.label}
          {t.count != null && <span className="n">{bn(t.count)}</span>}
        </button>
      ))}
    </div>
  );
}

export function SearchBox({ value, onChange, placeholder, className, ...rest }) {
  return (
    <div className={cx("k-search", className)}>
      <Search aria-hidden />
      <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} className="k-inp" {...rest} />
    </div>
  );
}

export function Field({ label, hint, error, required, className, children }) {
  return (
    <label className={cx("block min-w-0", className)}>
      <span className="k-lab">
        {label}
        {required && <span style={{ color: "var(--bad)" }}> *</span>}
      </span>
      {children}
      {error ? <span className="k-hint block" style={{ color: "var(--bad)" }}>{error}</span> : hint ? <span className="k-hint block">{hint}</span> : null}
    </label>
  );
}

export function KV({ k, children }) {
  return (
    <div className="k-kv">
      <span>{k}</span>
      <span>{children || "—"}</span>
    </div>
  );
}

/** tone: a | r | g | b */
export function Note({ tone, icon: Icon, title, children, className, ...rest }) {
  return (
    <div className={cx("k-note", tone, className)} {...rest}>
      {Icon && <Icon aria-hidden />}
      <div className="min-w-0 flex-1">
        {title && <b className="block font-semibold">{title}</b>}
        {children}
      </div>
    </div>
  );
}

/** Empty / no-result state: says what is missing and what to do next. */
export function Empty({ icon: Icon, title, children, action, className }) {
  return (
    <div className={cx("flex flex-col items-center px-6 py-12 text-center", className)}>
      {Icon && <Icon aria-hidden className="mb-3 size-7 text-ink-3" strokeWidth={1.7} />}
      <div className="k-h3">{title}</div>
      {children && <div className="k-sub mt-1 max-w-md">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** parts: [[value, cssColor]] — proportional bar; a plain number (0–100) draws a single bar. */
export function Bar({ value, parts, className }) {
  return (
    <div className={cx("k-bar", className)}>
      {parts
        ? parts.filter(([v]) => v > 0).map(([v, color], i) => <i key={i} style={{ flex: v, background: color }} />)
        : <i style={{ width: `${Math.max(0, Math.min(100, value || 0))}%` }} />}
    </div>
  );
}
