"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { AlertCircle, CheckCircle2, CreditCard, ShieldCheck, UserCheck } from "lucide-react";
import FormField from "@/components/panel/FormField";
import PasswordField from "@/components/kit/PasswordField";
import { Btn } from "@/components/kit";
import { Alert, AuthPage, SubmitButton, SUPPORT_URL } from "./AuthUI";

const DEV_ACCOUNTS = [
  { label: "Trainee", id: "teacher.men@fajracademy.io", pw: "Fajr@Teacher2026" },
  { label: "Instructor", id: "instructor.men@fajracademy.io", pw: "Fajr@Instructor2026" },
  { label: "Admin", id: "admin@fajracademy.io", pw: "Fajr@Admin2026" },
];

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const redirectParam = searchParams.get("redirect") || "";
  const reasonParam = searchParams.get("reason") || "";
  const paymentParam = searchParams.get("payment") || "";
  const resetParam = searchParams.get("reset") || "";

  const [identifier, setIdentifier] = useState(
    searchParams.get("email") || searchParams.get("phone") || ""
  );
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [unpaidInfo, setUnpaidInfo] = useState(null);
  const isDev = process.env.NODE_ENV !== "production";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setUnpaidInfo(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password: password.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success) {
        // Safe redirect check: ensure destination matches the user's role access
        const safeRedirect =
          redirectParam &&
          redirectParam.startsWith("/") &&
          !redirectParam.startsWith("//") &&
          !redirectParam.startsWith("/\\")
            ? redirectParam
            : null;

        let targetUrl = data.redirectUrl || "/dashboard";

        if (safeRedirect) {
          const isAdminPath = safeRedirect.startsWith("/admin");
          const isInstructorPath = safeRedirect.startsWith("/instructor");
          const isTraineePath = !isAdminPath && !isInstructorPath;

          const role = data.user?.role;
          const isUserAdmin = role === "admin" || role === "super-admin";
          const isUserInstructor = role === "instructor" || isUserAdmin;
          const isUserTrainee = ["teacher", "student", "participant"].includes(role);

          if (isAdminPath && isUserAdmin) {
            targetUrl = safeRedirect;
          } else if (isInstructorPath && isUserInstructor) {
            targetUrl = safeRedirect;
          } else if (isTraineePath && isUserTrainee) {
            targetUrl = safeRedirect;
          }
        }

        router.push(targetUrl);
        router.refresh();
        return; // keep the button in its loading state while the panel loads
      }

      if (data.isUnpaid) {
        setUnpaidInfo({ tranId: data.tranId, email: data.email, message: data.message });
      } else {
        setErrorMsg(data.message || "লগইন হয়নি। ইমেইল বা নম্বর আর পাসওয়ার্ড দেখে আবার চেষ্টা করুন।");
      }
    } catch {
      setErrorMsg("সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    }
    setLoading(false);
  };

  return (
    <AuthPage title="লগইন করুন" subtitle="ট্রেইনি, ইনস্ট্রাক্টর ও অ্যাডমিন, সবার জন্য একই পেজ">
      {errorMsg && <Alert icon={AlertCircle}>{errorMsg}</Alert>}

      {resetParam === "success" && !errorMsg && (
        <Alert tone="success" icon={CheckCircle2} title="পাসওয়ার্ড বদলানো হয়েছে">
          এখন নতুন পাসওয়ার্ড দিয়ে লগইন করুন।
        </Alert>
      )}
      {redirectParam.startsWith("/admin") && (
        <Alert tone="info" icon={ShieldCheck}>
          অ্যাডমিন প্যানেল দেখতে অ্যাডমিন অ্যাকাউন্টে লগইন করুন।
        </Alert>
      )}
      {redirectParam.startsWith("/instructor") && (
        <Alert tone="info" icon={UserCheck}>
          ইনস্ট্রাক্টর প্যানেল দেখতে ইনস্ট্রাক্টর অ্যাকাউন্টে লগইন করুন।
        </Alert>
      )}
      {reasonParam === "session_expired" && (
        <Alert tone="warning" icon={AlertCircle}>
          অনেকক্ষণ হয়ে গেছে, তাই আবার লগইন করতে হবে।
        </Alert>
      )}
      {reasonParam === "account_disabled" && (
        <Alert icon={AlertCircle}>এই অ্যাডমিন অ্যাকাউন্টটি বন্ধ করা হয়েছে বা আর নেই। সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।</Alert>
      )}
      {/* Returned from the gateway after a verified payment */}
      {paymentParam === "success" && (
        <Alert tone="success" icon={CheckCircle2} title="পেমেন্ট সফল হয়েছে">
          ভর্তির সময় দেওয়া ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।
        </Alert>
      )}
      {unpaidInfo && (
        <Alert tone="warning" icon={CreditCard} title="কোর্স ফি এখনো বাকি">
          {unpaidInfo.message}
          <Btn v="gold" href={`/payment/ssl-checkout?email=${encodeURIComponent(unpaidInfo.email || "")}`} className="mt-3 w-full">
            কোর্স ফি দিন
          </Btn>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="ইমেইল বা মোবাইল নম্বর"
          type="text"
          name="identifier"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={identifier}
          onChange={setIdentifier}
          placeholder="017XXXXXXXX"
        />
        <div className="relative">
          <PasswordField label="পাসওয়ার্ড" name="password" autoComplete="current-password" required value={password} onChange={setPassword} />
          <Link href="/forgot-password" className="absolute right-0 top-0 text-sm font-semibold text-brand hover:underline">
            ভুলে গেছেন?
          </Link>
        </div>
        <SubmitButton loading={loading} loadingText="লগইন হচ্ছে…">
          লগইন করুন
        </SubmitButton>
      </form>

      {/* Development quick-fill (never rendered in production builds) */}
      {isDev && (
        <div className="mt-5 flex flex-wrap items-center gap-2 text-sm text-ink-3">
          Dev:
          {DEV_ACCOUNTS.map((acc) => (
            <button
              key={acc.label}
              type="button"
              onClick={() => {
                setErrorMsg("");
                setUnpaidInfo(null);
                setIdentifier(acc.id);
                setPassword(acc.pw);
              }}
              className="cursor-pointer underline hover:text-ink"
            >
              {acc.label}
            </button>
          ))}
        </div>
      )}

      <dl className="mt-7 space-y-2.5 border-t border-line pt-5">
        <div className="flex justify-between gap-4">
          <dt>এখনো ভর্তি হননি?</dt>
          <dd>
            <Link href="/#register" className="font-semibold text-brand hover:underline">
              ভর্তি ফর্ম
            </Link>
          </dd>
        </div>
        <div className="flex justify-between gap-4">
          <dt>লগইনে সমস্যা?</dt>
          <dd>
            <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
              হেল্পলাইনে জানান
            </a>
          </dd>
        </div>
      </dl>
    </AuthPage>
  );
}
