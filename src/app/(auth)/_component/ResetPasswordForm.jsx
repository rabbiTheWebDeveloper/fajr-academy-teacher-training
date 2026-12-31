"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";
import PasswordField from "@/components/kit/PasswordField";
import { Btn, bn } from "@/components/kit";
import { Alert, AuthPage, SubmitButton } from "./AuthUI";

const MIN_LENGTH = 6; // keep in sync with MIN_PASSWORD_LENGTH in src/lib/password.js

export default function ResetPasswordForm() {
  const router = useRouter();
  const token = useSearchParams().get("token") || "";

  // "checking" → "ready" | "invalid"
  const [status, setStatus] = useState(token ? "checking" : "invalid");
  const [invalidMsg, setInvalidMsg] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    fetch(`/api/auth/reset-password?token=${encodeURIComponent(token)}`, { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.valid) setStatus("ready");
        else {
          setInvalidMsg(data.message || "");
          setStatus("invalid");
        }
      })
      .catch(() => {
        // Couldn't check (network) — let the user try; the POST validates again.
        if (!cancelled) setStatus("ready");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const next = password.trim();
    if (next.length < MIN_LENGTH) {
      setErrorMsg(`পাসওয়ার্ড কমপক্ষে ${bn(MIN_LENGTH)} অক্ষরের হতে হবে।`);
      return;
    }
    if (next !== confirm.trim()) {
      setErrorMsg("দুটি পাসওয়ার্ড মিলছে না। আবার লিখুন।");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password: next }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        const qs = new URLSearchParams({ reset: "success" });
        if (data.email) qs.set("email", data.email);
        router.replace(`/login?${qs}`);
        return; // keep the spinner until the login page shows
      }
      if (data.expired) {
        setInvalidMsg(data.message || "");
        setStatus("invalid");
      } else {
        setErrorMsg(data.message || "পাসওয়ার্ড বদলানো যায়নি। আবার চেষ্টা করুন।");
      }
    } catch {
      setErrorMsg("সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    }
    setLoading(false);
  };

  if (status === "checking") return <AuthPage title="লিংক দেখা হচ্ছে…" subtitle="কয়েক সেকেন্ড লাগবে।" />;

  if (status === "invalid") {
    return (
      <AuthPage back title="লিংকটি আর কাজ করছে না" subtitle={invalidMsg || "লিংকের সময় শেষ হয়ে গেছে বা লিংকটি ঠিক নয়। নতুন একটি লিংক নিন।"}>
        <Btn v="p" size="lg" href="/forgot-password" className="w-full">
          নতুন লিংক নিন
        </Btn>
      </AuthPage>
    );
  }

  return (
    <AuthPage back title="নতুন পাসওয়ার্ড দিন" subtitle="মনে রাখতে পারবেন, কিন্তু অন্য কেউ আন্দাজ করতে পারবে না, এমন কিছু দিন।">
      {errorMsg && <Alert icon={AlertCircle}>{errorMsg}</Alert>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <PasswordField
          label="নতুন পাসওয়ার্ড"
          name="new-password"
          autoComplete="new-password"
          autoFocus
          required
          minLength={MIN_LENGTH}
          maxLength={128}
          value={password}
          onChange={setPassword}
          hint={`কমপক্ষে ${bn(MIN_LENGTH)} অক্ষর`}
        />
        <PasswordField label="আবার লিখুন" name="confirm-password" autoComplete="new-password" required maxLength={128} value={confirm} onChange={setConfirm} />
        <SubmitButton loading={loading} loadingText="সংরক্ষণ হচ্ছে…">
          নতুন পাসওয়ার্ড রাখুন
        </SubmitButton>
      </form>
    </AuthPage>
  );
}
