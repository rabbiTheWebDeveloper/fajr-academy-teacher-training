"use client";

import { useState } from "react";
import { AlertCircle, MailCheck } from "lucide-react";
import FormField from "@/components/panel/FormField";
import { Btn, bn } from "@/components/kit";
import { Alert, AuthPage, SubmitButton, SUPPORT_URL } from "./AuthUI";

export default function ForgotPasswordForm() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [sent, setSent] = useState(null); // { maskedEmail, minutes }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setSent({ maskedEmail: data.maskedEmail || "", minutes: data.expiresInMinutes || 30 });
      } else {
        setErrorMsg(data.message || "লিংক পাঠানো যায়নি। আবার চেষ্টা করুন।");
      }
    } catch {
      setErrorMsg("সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <AuthPage back title="ইমেইল দেখুন" subtitle="পাসওয়ার্ড বদলানোর লিংক পাঠানো হয়েছে।">
        <div className="k-note b">
          <MailCheck aria-hidden />
          <div className="min-w-0 flex-1">
            {sent.maskedEmail && (
              <b dir="ltr" className="block font-semibold wrap-anywhere">
                {sent.maskedEmail}
              </b>
            )}
            লিংকটি {bn(sent.minutes)} মিনিট কাজ করবে। ইনবক্সে না পেলে Spam বা Promotions ফোল্ডার দেখুন।
          </div>
        </div>
        <Btn onClick={() => setSent(null)} className="mt-4 w-full">
          ইমেইল পাননি? আবার পাঠান
        </Btn>
      </AuthPage>
    );
  }

  return (
    <AuthPage back title="পাসওয়ার্ড ভুলে গেছেন?" subtitle="ইমেইল বা মোবাইল নম্বর দিন। আপনার ইমেইলে রিসেট লিংক যাবে।">
      {errorMsg && <Alert icon={AlertCircle}>{errorMsg}</Alert>}
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="ইমেইল বা মোবাইল নম্বর"
          type="text"
          name="identifier"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          autoFocus
          required
          value={identifier}
          onChange={setIdentifier}
          placeholder="017XXXXXXXX"
        />
        <SubmitButton loading={loading} loadingText="পাঠানো হচ্ছে…">
          রিসেট লিংক পাঠান
        </SubmitButton>
      </form>
      <p className="mt-5 text-ink-2">
        ইমেইলে ঢুকতে পারছেন না?{" "}
        <a href={SUPPORT_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
          হেল্পলাইনে জানান
        </a>
      </p>
    </AuthPage>
  );
}
