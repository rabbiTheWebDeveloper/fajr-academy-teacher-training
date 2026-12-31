"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CircleCheck, Printer, ReceiptText, TriangleAlert } from "lucide-react";
import { Btn, Chip, Empty, KV, Note } from "@/components/kit";
import PaymentRequiredCard, { latestUnpaidAttempt } from "../_shared/PaymentRequiredCard";
import { checkoutHref, formatAmount, formatDate, paymentMethodText, paymentStatusInfo, PAYMENT_PURPOSE, RETRYABLE_PAYMENT, traineeIdOf } from "../_shared/format";

// Only the receipt goes on paper.
const PRINT_CSS = `
@media print {
  @page { margin: 16mm; }
  body * { visibility: hidden !important; }
  #receipt, #receipt * { visibility: visible !important; }
  #receipt { position: absolute; left: 0; top: 0; width: 100%; border: 0; }
  #receipt .no-print { display: none !important; }
}`;

const hasRefund = (p) => Boolean(p?.refund && (p.refund.refId || p.refund.status || Number(p.refund.amount) > 0));

/** Sum of VALID payments, per currency ("৳২,০০০" or "৳১,০০০ + ১০ USD"). */
function totalPaid(payments) {
  const sums = {};
  for (const p of payments) {
    const cur = p.currency || "BDT";
    sums[cur] = (sums[cur] || 0) + (Number(p.amount) || 0);
  }
  return Object.entries(sums)
    .map(([cur, amt]) => formatAmount(amt, cur))
    .join(" + ");
}

/** The official receipt of one successful payment; the same block is what gets printed. */
function Receipt({ payment: p, user, contact }) {
  return (
    <section id="receipt" className="k-card px-5 py-6 sm:px-7" aria-label="রসিদ">
      <style>{PRINT_CSS}</style>
      <div className="flex items-start justify-between gap-3 border-b border-line-2 pb-5">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/fajr-logo.png" alt="" className="size-11 rounded-[10px] object-cover" />
          <div className="leading-tight">
            <div className="font-bold">ফজর একাডেমি</div>
            <div className="k-meta">অফিসিয়াল রসিদ</div>
          </div>
        </div>
        <Chip tone="g">পরিশোধিত</Chip>
      </div>
      <div className="py-1.5">
        <KV k="নাম">{user.fullName}</KV>
        <KV k="ট্রেইনি আইডি">{traineeIdOf(user)}</KV>
        <KV k="মোবাইল">{user.phone}</KV>
        <KV k="ইমেইল">{user.email}</KV>
        <KV k="বিবরণ">{[PAYMENT_PURPOSE[p.purpose] || "কোর্স ফি", p.courseName].filter(Boolean).join(", ")}</KV>
        <KV k="TrxID">{p.tranId}</KV>
        {p.bankTranId && <KV k="ব্যাংক TrxID">{p.bankTranId}</KV>}
        {p.valId && <KV k="যাচাই নম্বর">{p.valId}</KV>}
        <KV k="তারিখ">{formatDate(p.finalizedAt || p.createdAt, { time: true })}</KV>
        <KV k="মাধ্যম">{paymentMethodText(p)}</KV>
        {hasRefund(p) && <KV k="টাকা ফেরত">{[Number(p.refund.amount) > 0 && formatAmount(p.refund.amount, p.currency), p.refund.status].filter(Boolean).join(", ")}</KV>}
      </div>
      <div className="flex items-baseline justify-between gap-4 py-4">
        <span className="font-semibold">মোট</span>
        <span className="text-[1.75rem] font-bold leading-none">{formatAmount(p.amount, p.currency)}</span>
      </div>
      <p className="k-meta border-t border-line-2 pt-3.5">
        কম্পিউটারে তৈরি রসিদ, স্বাক্ষর লাগে না। {["www.fajracademy.io", contact.helplinePhone, contact.supportEmail].filter(Boolean).join(", ")}
      </p>
      <Btn v="p" icon={Printer} className="no-print mt-4 w-full" onClick={() => window.print()}>
        প্রিন্ট বা PDF
      </Btn>
    </section>
  );
}

export default function PaymentsClient({ user, paid = false, payments = [], enrolledCourses = [], primaryCourseId = "", initialInvoice = "", contact = {} }) {
  const router = useRouter();
  const receiptRef = useRef(null);
  const valid = payments.filter((p) => p.status === "VALID");
  const [picked, setPicked] = useState(initialInvoice);
  const open = valid.find((p) => p.tranId === picked) || valid[0] || null;
  const invoiceMissing = Boolean(initialInvoice) && !valid.some((p) => p.tranId === initialInvoice);
  const enrolledIds = enrolledCourses.map((c) => c.courseId);
  const courseNames = enrolledCourses.map((c) => c.name).join(", ");

  const pick = (tranId) => {
    setPicked(tranId);
    if (initialInvoice) router.replace("/payments", { scroll: false });
    // Below 1024px the receipt sits under the list.
    if (window.innerWidth < 1024) receiptRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div>
      <div className="mb-5">
        <h1 className="k-h1">পেমেন্ট</h1>
        <p className="text-ink-2">সব পেমেন্ট ও রসিদ এক জায়গায়</p>
      </div>

      {invoiceMissing && (
        <Note tone="a" icon={TriangleAlert} className="mb-4">
          {initialInvoice} নম্বরের কোনো রসিদ নেই। রসিদ শুধু সফল পেমেন্টের হয়।
        </Note>
      )}

      <div className={`grid grid-cols-1 items-start gap-5 lg:gap-6 ${open ? "lg:grid-cols-[minmax(0,1fr)_420px]" : ""}`}>
        <div className="min-w-0 space-y-5">
          {!paid ? (
            <PaymentRequiredCard courseId={primaryCourseId} lastAttempt={latestUnpaidAttempt(payments, primaryCourseId)} history={false} />
          ) : (
            <section className="k-card flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-5 sm:px-6">
              <CircleCheck aria-hidden className="size-8 shrink-0 text-good" />
              <div className="min-w-0 flex-[1_1_12rem]">
                <h2 className="k-h2">{user.paymentStatus === "free" ? "আপনার ভর্তি ফ্রি" : "কোর্স ফি পরিশোধ হয়েছে"}</h2>
                <p className="k-sub">{courseNames ? `${courseNames} আপনার অ্যাকাউন্টে চালু আছে` : "আপনার অ্যাকাউন্ট চালু আছে"}</p>
              </div>
              {valid.length > 0 && <span className="text-[1.75rem] font-bold leading-none">{totalPaid(valid)}</span>}
            </section>
          )}

          <section className="k-card">
            {payments.length === 0 ? (
              <Empty icon={ReceiptText} title="এখনো কোনো পেমেন্ট নেই" />
            ) : (
              <>
                <div className="k-th max-md:!hidden md:grid-cols-[108px_minmax(0,1fr)_92px_84px_128px]">
                  <span>তারিখ</span>
                  <span>কোর্স</span>
                  <span>মাধ্যম</span>
                  <span>পরিমাণ</span>
                  <span>অবস্থা</span>
                </div>
                <ul>
                  {payments.map((p) => {
                    const [label, tone] = paymentStatusInfo(p.status);
                    const isValid = p.status === "VALID";
                    const retry = RETRYABLE_PAYMENT.includes(p.status) && p.courseId && !enrolledIds.includes(p.courseId);
                    const selected = isValid && open?.tranId === p.tranId;
                    const body = (
                      <>
                        <span className="text-sm text-ink-2 max-md:order-2">
                          {formatDate(p.createdAt)}
                          <span className="md:hidden">, {paymentMethodText(p)}</span>
                        </span>
                        <span className="min-w-0 max-md:order-first max-md:col-span-1">
                          <span className="block font-semibold leading-snug">{p.courseName || PAYMENT_PURPOSE[p.purpose] || "কোর্স ফি"}</span>
                          <span className="k-meta block wrap-anywhere">{p.tranId}</span>
                          {hasRefund(p) && (
                            <span className="k-meta block">{["টাকা ফেরত", Number(p.refund.amount) > 0 && formatAmount(p.refund.amount, p.currency), p.refund.refId, p.refund.requestedAt && formatDate(p.refund.requestedAt)].filter(Boolean).join(", ")}</span>
                          )}
                        </span>
                        <span className="truncate text-sm max-md:hidden">{paymentMethodText(p)}</span>
                        <span className="font-semibold max-md:order-1 max-md:text-right">{formatAmount(p.amount, p.currency)}</span>
                        <span className="max-md:order-3 max-md:text-right">
                          <Chip tone={tone}>{label}</Chip>
                        </span>
                      </>
                    );
                    const cls = `k-row md:grid-cols-[108px_minmax(0,1fr)_92px_84px_128px] max-md:grid-cols-[minmax(0,1fr)_auto] max-md:!gap-y-1.5 ${selected ? "sel" : ""} ${retry ? "!border-0" : ""}`;
                    return (
                      <li key={p._id || p.tranId} className="border-b border-line-2 last:border-0">
                        {isValid ? (
                          <button type="button" aria-pressed={selected} aria-label={`${p.tranId} রসিদ দেখুন`} onClick={() => pick(p.tranId)} className={cls}>
                            {body}
                          </button>
                        ) : (
                          <div className={cls}>{body}</div>
                        )}
                        {retry && (
                          <div className="-mt-1 px-4 pb-4 sm:px-5 md:pl-[calc(108px+2.25rem)]">
                            <Btn size="sm" href={checkoutHref(p.courseId)}>
                              আবার চেষ্টা করুন
                            </Btn>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
          {payments.length > valid.length && <p className="k-sub">পেমেন্ট সফল না হয়েও টাকা কাটা গেলে TrxID-সহ নিচের হেল্পলাইনে জানান।</p>}
        </div>

        {open && (
          <div ref={receiptRef} className="scroll-mt-20 lg:sticky lg:top-24">
            <Receipt payment={open} user={user} contact={contact} />
          </div>
        )}
      </div>
    </div>
  );
}
