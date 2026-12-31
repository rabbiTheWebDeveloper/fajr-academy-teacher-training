import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Btn, Note } from "@/components/kit";

/** Shared building blocks for the login / forgot-password / reset-password screens. */

export const SUPPORT_URL = "https://wa.me/8801410764581?text=Login%20Help%20Fajr%20TOT";

export function AuthPage({ title, subtitle, back = false, children }) {
  return (
    <>
      {back && (
        <Link href="/login" className="mb-4 inline-flex items-center gap-1.5 font-semibold text-brand hover:underline">
          <ArrowLeft aria-hidden className="size-[18px]" /> লগইনে ফিরে যান
        </Link>
      )}
      <h1 className="text-[1.625rem] font-bold leading-tight sm:text-[2rem]">{title}</h1>
      {subtitle && <p className="mt-1.5 text-ink-2">{subtitle}</p>}
      <div className="mt-6">{children}</div>
    </>
  );
}

const TONES = { error: "r", warning: "a", success: "g", info: "b" };

export function Alert({ tone = "error", ...rest }) {
  return <Note tone={TONES[tone]} role={tone === "error" ? "alert" : "status"} className="mb-4" {...rest} />;
}

export function SubmitButton({ loading, loadingText, children }) {
  return (
    <Btn v="p" size="lg" type="submit" disabled={loading} className="w-full">
      {loading ? loadingText : children}
    </Btn>
  );
}
