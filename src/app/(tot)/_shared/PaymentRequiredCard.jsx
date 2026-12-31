import { Clock, CreditCard, LockKeyhole } from "lucide-react";
import { Btn, Chip } from "@/components/kit";
import { checkoutHref, formatAmount, formatDate, paymentStatusInfo } from "./format";

/**
 * Shown instead of class links, materials and results while the trainee has not paid.
 * `lastAttempt` is the trainee's most recent non-VALID payment (if any).
 */
export default function PaymentRequiredCard({ courseId, lastAttempt = null, history = true, className = "" }) {
  const pending = lastAttempt?.status === "PENDING";
  const [label, tone] = lastAttempt ? paymentStatusInfo(lastAttempt.status) : [];
  const Icon = pending ? Clock : LockKeyhole;

  return (
    <section className={`k-card k-pad ${className}`}>
      <div className="flex items-start gap-4">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-sun-soft text-sun-ink">
          <Icon aria-hidden className="size-6" />
        </span>
        <div className="min-w-0">
          <h2 className="k-h2">{pending ? "আপনার পেমেন্ট যাচাই হচ্ছে" : "কোর্স ফি এখনো দেওয়া হয়নি"}</h2>
          <p className="mt-1 max-w-2xl text-ink-2">
            {pending
              ? "যাচাই শেষ হলে কোর্স নিজে থেকেই চালু হবে। কয়েক মিনিট পর পেজটি রিফ্রেশ করুন। টাকা কেটে গেছে কিন্তু কোর্স চালু হয়নি, এমন হলে TrxID-সহ হেল্পলাইনে জানান।"
              : "ফি দিলেই ক্লাসের লিংক, WhatsApp গ্রুপ ও স্টাডি বুকস খুলে যাবে।"}
          </p>
        </div>
      </div>

      {lastAttempt && (
        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-[10px] bg-sunk px-4 py-3 text-sm">
          <span className="text-ink-2">শেষ চেষ্টা</span>
          <span className="font-semibold wrap-anywhere">{lastAttempt.tranId}</span>
          <span>{formatAmount(lastAttempt.amount, lastAttempt.currency)}</span>
          {lastAttempt.createdAt && <span className="text-ink-2">{formatDate(lastAttempt.createdAt, { time: true })}</span>}
          <Chip tone={tone}>{label}</Chip>
        </div>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <Btn v="gold" size="lg" icon={CreditCard} href={checkoutHref(courseId)}>
          {pending ? "আবার পেমেন্ট করুন" : "কোর্স ফি দিন"}
        </Btn>
        {history && (
          <Btn v="q" href="/payments">
            আগের পেমেন্ট দেখুন
          </Btn>
        )}
      </div>
    </section>
  );
}

/**
 * Latest non-VALID payment for the course the card asks the trainee to pay for
 * (payments without a course code, from older registrations, count as that course).
 */
export function latestUnpaidAttempt(payments = [], courseId = "") {
  return payments.find((p) => p.status !== "VALID" && (!courseId || !p.courseId || p.courseId === courseId)) || null;
}
