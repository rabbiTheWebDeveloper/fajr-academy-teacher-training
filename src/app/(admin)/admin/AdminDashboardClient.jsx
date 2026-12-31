'use client';

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Lock, Megaphone, MoreHorizontal, Pin, PinOff, Trash2, Video } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import Horizon from "@/components/kit/Horizon";
import { Bar, Btn, Chip, Empty, Field, Note, Who, bn, taka } from "@/components/kit";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { PAYMENT_CHIP, batchName, batchShort, courseShort } from "@/lib/batch";
import { ago, clock, courseHorizon, longDate } from "@/lib/horizon";
import { useAdminAccess } from "../AdminAccessContext";
import { PERMISSION_MODULES } from "@/lib/rbac";
import { AdminToast, DbErrorBanner, callApi, formatMoney, useConfirm, useToast } from "../_shared/admin-ui";

const PRIORITY = { important: ["জরুরি", "a"], urgent: ["অতি জরুরি", "r"] };
const EMPTY_NOTICE = { title: "", content: "", track: "all", priority: "normal", isPinned: false };

/** One waiting job: how many, what, and the button that starts it. */
function Todo({ n, title, sub, href, action, primary }) {
  return (
    <div className="flex items-center gap-4 border-b border-line-2 py-3.5 last:border-0 sm:gap-[1.125rem]">
      <div className="w-9 shrink-0 text-right text-[1.625rem] font-bold leading-none text-brand">{bn(n)}</div>
      <div className="min-w-0 flex-1">
        <div className="k-h3">{title}</div>
        {sub && <div className="k-sub">{sub}</div>}
      </div>
      <Btn v={primary ? "p" : undefined} size="sm" href={href}>
        {action}
      </Btn>
    </div>
  );
}

/** Batch switcher + the sky with the next class and its Meet link. */
function BatchHorizon({ courses, now, canEditClass }) {
  const [active, setActive] = useState(0);
  const course = courses[Math.min(active, courses.length - 1)];
  const { stops, progress, next } = courseHorizon(course, now);
  const at = next?.when?.at;
  const day = next?.dateText;
  let title = "সব সেশন শেষ হয়েছে";
  if (next) {
    if (next.state === "live") title = `${next.name} এখন চলছে`;
    else if (at && next.when.hasTime) title = `${day} ${clock(at)} টায় ${next.name}`;
    else title = day ? `${next.name}, ${day}` : `${next.name}-এর তারিখ ঠিক হয়নি`;
  }

  return (
    <Horizon stops={stops} progress={progress} className="mb-5 min-h-[330px] sm:min-h-[292px]">
      <div className="relative z-[1] max-w-[420px] p-5 sm:p-7 sm:pt-6">
        {courses.length > 1 && (
          <div className="k-seg" role="tablist" aria-label="ব্যাচ">
            {courses.map((c, i) => (
              <button key={c.courseId} type="button" role="tab" aria-selected={i === active} className={i === active ? "on" : ""} onClick={() => setActive(i)}>
                {courseShort(c)}
              </button>
            ))}
          </div>
        )}
        <h2 className="mt-4 text-[1.375rem] font-bold leading-[1.3] sm:mt-[1.375rem] sm:text-[1.6875rem]">{title}</h2>
        {next && (
          <p className="mt-1.5 opacity-95">
            <span className="line-clamp-1">{next.module.title}</span>
            {(next.module.trainerName || course.instructor) && <span className="line-clamp-1">ট্রেইনার: {next.module.trainerName || course.instructor}</span>}
          </p>
        )}
        {next && (
          <div className="mt-4 flex flex-wrap items-center gap-3 sm:mt-5">
            {next.meetLink ? (
              <>
                <Btn v="gold" icon={Video} href={next.meetLink} external>
                  মিট খুলুন
                </Btn>
                <span className="text-sm">লিংক যোগ করা আছে</span>
              </>
            ) : (
              <>
                {canEditClass && (
                  <Btn v="gold" icon={Video} href={`/admin/classes?course=${encodeURIComponent(course.courseId)}`}>
                    মিট লিংক যোগ করুন
                  </Btn>
                )}
                <span className="text-sm">লিংক এখনো যোগ হয়নি</span>
              </>
            )}
          </div>
        )}
      </div>
    </Horizon>
  );
}

export default function AdminDashboardClient({ stats, now, loadError, notice: pageNotice }) {
  const router = useRouter();
  const { can, isSuper, roleLabel } = useAdminAccess();

  // Role-wise home: every card, list and button below follows what this role may do.
  // (The server also skips the queries for modules the role cannot read.)
  const canPayments = can("payments");
  const canTots = can("tots");
  const canLeads = can("leads");
  const canEvaluations = can("evaluations");
  const canNotices = can("announcements");
  const canVerifyPayment = can("payments", "update");
  const canPostNotice = can("announcements", "create");
  const canPinNotice = can("announcements", "update");
  const canDeleteNotice = isSuper; // deleting is super-admin only
  const hasModules = isSuper || PERMISSION_MODULES.some((m) => can(m.id));

  const [isRefreshing, startRefresh] = useTransition();
  const [verifyingId, setVerifyingId] = useState(null);
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const [showNoticeModal, setShowNoticeModal] = useState(false);
  const [showAllNotices, setShowAllNotices] = useState(false);
  const [noticeForm, setNoticeForm] = useState(EMPTY_NOTICE);
  const [savingNotice, setSavingNotice] = useState(false);
  const [busyNoticeId, setBusyNoticeId] = useState(null);

  const refresh = () => startRefresh(() => router.refresh());

  const handleVerifyPayment = async (payment) => {
    if (
      !(await confirm(
        `"${payment.userName || payment.userEmail}"-এর ${formatMoney(payment.amount, payment.currency)} পেমেন্টটি VALID হিসেবে যাচাই করবেন?\n\nএতে ট্রেইনির অ্যাকাউন্ট ও কোর্স এনরোলমেন্ট সক্রিয় হবে।`,
        { title: "পেমেন্ট যাচাই করবেন?", confirmLabel: "হ্যাঁ, যাচাই করুন" }
      ))
    )
      return;
    setVerifyingId(payment._id);
    const { ok, message } = await callApi("/api/admin/payments", {
      method: "PATCH",
      body: { paymentId: payment._id, status: "VALID" },
    });
    setVerifyingId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    showToast(message || "পেমেন্ট সফলভাবে ভেরিফাই করা হয়েছে!");
    refresh();
  };

  const handleBroadcastNotice = async (e) => {
    e.preventDefault();
    if (!noticeForm.title.trim() || !noticeForm.content.trim()) {
      showToast("শিরোনাম ও নোটিশের বিবরণ আবশ্যক!", "error");
      return;
    }
    setSavingNotice(true);
    const { ok, message } = await callApi("/api/admin/announcements", { method: "POST", body: noticeForm });
    setSavingNotice(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    showToast(message || "ঘোষণা সফলভাবে ব্রডকাস্ট হয়েছে!");
    setShowNoticeModal(false);
    setNoticeForm(EMPTY_NOTICE);
    refresh();
  };

  const handleTogglePin = async (notice) => {
    setBusyNoticeId(notice._id);
    const { ok, message } = await callApi("/api/admin/announcements", {
      method: "PATCH",
      body: { id: notice._id, isPinned: !notice.isPinned },
    });
    setBusyNoticeId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    showToast(notice.isPinned ? "নোটিশটি আনপিন করা হয়েছে।" : "নোটিশটি উপরে পিন করা হয়েছে।");
    refresh();
  };

  const handleDeleteNotice = async (notice) => {
    if (!(await confirm(`"${notice.title}" নোটিশটি স্থায়ীভাবে মুছে ফেলবেন? ট্রেইনি ও শিক্ষকদের ফিড থেকেও এটি সরে যাবে।`, { tone: "danger", title: "নোটিশ মুছে ফেলবেন?" }))) return;
    setBusyNoticeId(notice._id);
    const { ok, message } = await callApi(`/api/admin/announcements?id=${encodeURIComponent(notice._id)}`, { method: "DELETE" });
    setBusyNoticeId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    showToast(message || "নোটিশ মুছে ফেলা হয়েছে।");
    refresh();
  };

  const notices = stats.notices || [];
  const visibleNotices = showAllNotices ? notices : notices.slice(0, 4);

  const inReviewText = stats.inReview.map((e) => `${e.traineeName}, ${bn(e.totalScore)} নম্বর`).join("; ");
  const todos = [
    canPayments && stats.pendingPayments > 0 && {
      n: stats.pendingPayments,
      title: "পেমেন্ট যাচাই বাকি",
      sub: `সবচেয়ে পুরোনোটি ${ago(stats.oldestPendingAt, now)}, মোট ${taka(stats.pendingAmount)}`,
      href: "/admin/payments",
      action: "যাচাই করুন",
    },
    canLeads && stats.dueLeads > 0 && {
      n: stats.dueLeads,
      title: "লিডকে আজ ফোন করার কথা",
      sub: stats.dueInterested > 0 ? `এর মধ্যে ${bn(stats.dueInterested)} জন আগ্রহী জানিয়েছেন` : "ফলো-আপের সময় হয়েছে",
      href: "/admin/leads",
      action: "কল তালিকা",
    },
    canTots && stats.pendingTrainees > 0 && {
      n: stats.pendingTrainees,
      title: "ট্রেইনির পেমেন্ট বাকি",
      sub: "অ্যাকাউন্ট আছে, কোর্স এখনো চালু হয়নি",
      href: "/admin/tots",
      action: "ট্রেইনি দেখুন",
    },
    canEvaluations && stats.inReviewCount > 0 && {
      n: stats.inReviewCount,
      title: "মূল্যায়ন পর্যালোচনায় আছে",
      sub: inReviewText,
      href: "/admin/evaluations",
      action: "ফলাফল দেখুন",
    },
  ].filter(Boolean);
  const showTodos = canPayments || canLeads || canTots || canEvaluations;
  const showStatus = canPayments || canTots || canEvaluations;
  const evalParts = [
    ["নিয়োগ", stats.hiredCount, "var(--good)"],
    ["সনদ", stats.certifiedCount, "var(--brand)"],
    ["পর্যালোচনা", stats.inReviewCount, "var(--sun)"],
    ["আবার", stats.retakeCount, "var(--bad)"],
  ];

  return (
    <div aria-busy={isRefreshing}>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="আজকের কাজ"
        sub={longDate(now)}
        actions={
          canPostNotice && (
            <Btn icon={Megaphone} onClick={() => setShowNoticeModal(true)}>
              ঘোষণা পাঠান
            </Btn>
          )
        }
      />

      <DbErrorBanner message={loadError} onRetry={refresh} retrying={isRefreshing} />

      {pageNotice === "no_access" && (
        <Note tone="a" icon={AlertTriangle} role="alert" className="mb-5">
          আপনার রোলে সেই পেজটি দেখার অনুমতি নেই। দরকার হলে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।
        </Note>
      )}

      {!hasModules && (
        <div className="k-card">
          <Empty icon={Lock} title="এখনো কোনো পেজের অনুমতি দেওয়া হয়নি">
            আপনার “{roleLabel}” রোলে কোনো অনুমতি চালু নেই। সুপার অ্যাডমিনকে রোলের অনুমতি ঠিক করে দিতে বলুন।
          </Empty>
        </div>
      )}

      {stats.courses.length > 0 && <BatchHorizon courses={stats.courses} now={now} canEditClass={can("classes", "update")} />}

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        {showTodos && (
          <section className="k-card px-5 pb-2 pt-5 sm:px-6">
            <h2 className="k-h2">আপনার অপেক্ষায়</h2>
            {todos.length > 0 ? (
              todos.map((t, i) => <Todo key={t.href} {...t} primary={i === 0} />)
            ) : (
              <Empty icon={CheckCircle2} title={loadError ? "তথ্য লোড হয়নি" : "আজ আর কোনো কাজ বাকি নেই"} className="py-9">
                {loadError ? "পেজটি আবার লোড করুন।" : "নতুন পেমেন্ট বা লিড এলে এখানেই দেখাবে।"}
              </Empty>
            )}
          </section>
        )}

        {showStatus && (
          <section className="k-card k-pad">
            <h2 className="k-h2">এখনকার অবস্থা</h2>
            {canPayments && (
              <div className="mt-3">
                <div className="k-sub">যাচাই হওয়া ফি</div>
                <div className="text-[2rem] font-bold leading-tight">{taka(stats.totalRevenue)}</div>
                <div className="k-sub">{bn(stats.validPayments)}টি পেমেন্ট থেকে</div>
              </div>
            )}
            {canTots && (
              <div className={canPayments ? "mt-4 border-t border-line-2 pt-4" : "mt-3"}>
                <div className="flex justify-between text-sm">
                  <b className="font-semibold">ট্রেইনি {bn(stats.totalTrainees)} জন</b>
                  <span className="text-ink-2">{bn(stats.paidTrainees)} জন পরিশোধিত</span>
                </div>
                <Bar className="my-2" value={stats.totalTrainees ? (stats.paidTrainees / stats.totalTrainees) * 100 : 0} />
                <div className="flex justify-between text-xs text-ink-2">
                  <span>পুরুষ {bn(stats.menTrainees)}</span>
                  <span>নারী {bn(stats.womenTrainees)}</span>
                </div>
              </div>
            )}
            {canEvaluations && (
              <div className={canPayments || canTots ? "mt-4 border-t border-line-2 pt-4" : "mt-3"}>
                <div className="flex justify-between text-sm">
                  <b className="font-semibold">মূল্যায়িত {bn(stats.totalEvaluated)} জন</b>
                  {stats.totalEvaluated > 0 && <span className="text-ink-2">গড় {bn(stats.averageScore.toFixed(1))}</span>}
                </div>
                <Bar className="my-2" parts={evalParts.map(([, n, color]) => [n, color])} />
                <div className="flex justify-between text-xs text-ink-2">
                  {evalParts.map(([label, n]) => (
                    <span key={label}>
                      {label} {bn(n)}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>
        )}

        {canPayments && (
          <section className="k-card px-5 pb-1.5 pt-4 sm:px-6">
            <div className="flex items-center justify-between">
              <h2 className="k-h2">সর্বশেষ পেমেন্ট</h2>
              <Btn v="q" size="sm" href="/admin/payments">
                সব পেমেন্ট
              </Btn>
            </div>
            {stats.recentPayments.length === 0 ? (
              <Empty title="এখনো কোনো পেমেন্ট আসেনি" className="py-8" />
            ) : (
              stats.recentPayments.map((p) => {
                const [label, tone] = PAYMENT_CHIP[p.status] || [p.status, ""];
                return (
                  <div key={p._id} className="flex items-center gap-3 border-b border-line-2 py-[0.6875rem] last:border-0 sm:gap-4">
                    <Who className="flex-1" name={p.userName || p.userEmail} sub={`${p.cardType || p.paymentMethod || "মাধ্যম নেই"}, ${batchShort(p.track)}`} />
                    <div className="hidden w-28 text-sm text-ink-2 md:block">{ago(p.createdAt, now)}</div>
                    <div className="text-right font-semibold sm:w-16">{taka(p.amount, p.currency)}</div>
                    <div className="flex justify-end sm:w-[7.5rem]">
                      {p.status === "PENDING" && canVerifyPayment ? (
                        <Btn size="sm" onClick={() => handleVerifyPayment(p)} disabled={verifyingId === p._id || isRefreshing}>
                          {verifyingId === p._id ? "হচ্ছে…" : "যাচাই করুন"}
                        </Btn>
                      ) : (
                        <Chip tone={tone}>{label}</Chip>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </section>
        )}

        {canNotices && (
          <section className="k-card px-5 py-4 sm:px-6">
            <h2 className="k-h2">নোটিশ বোর্ড</h2>
            {notices.length === 0 ? (
              <p className="k-sub mt-2 pb-1">এখনো কোনো নোটিশ নেই। ওপরের “ঘোষণা পাঠান” থেকে প্রথমটি দিন।</p>
            ) : (
              <ul className="mt-1">
                {visibleNotices.map((n) => (
                  <li key={n._id} className="flex items-start gap-3 border-b border-line-2 py-3 last:border-0">
                    {n.isPinned ? <Pin className="mt-1 size-[17px] shrink-0 text-sun-ink" aria-label="পিন করা" /> : <Megaphone className="mt-1 size-[17px] shrink-0 text-ink-3" aria-hidden />}
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">
                        {n.title}
                        {PRIORITY[n.priority] && (
                          <Chip tone={PRIORITY[n.priority][1]} className="ml-2 align-middle">
                            {PRIORITY[n.priority][0]}
                          </Chip>
                        )}
                      </div>
                      <p className="line-clamp-2 text-sm text-ink-2">{n.content}</p>
                      <p className="k-meta">{[batchName(n.track), n.instructorName, ago(n.createdAt, now)].filter(Boolean).join(", ")}</p>
                    </div>
                    {(canPinNotice || canDeleteNotice) && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" disabled={busyNoticeId === n._id} aria-label={`${n.title}: আরও`} className="k-btn ic sm -mr-2 border-transparent">
                            <MoreHorizontal />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="min-w-44 rounded-xl p-1.5">
                          {canPinNotice && (
                            <DropdownMenuItem onSelect={() => handleTogglePin(n)} className="cursor-pointer gap-3 rounded-lg py-2.5 text-[0.9375rem]">
                              {n.isPinned ? <PinOff /> : <Pin />} {n.isPinned ? "পিন সরান" : "ওপরে পিন করুন"}
                            </DropdownMenuItem>
                          )}
                          {canDeleteNotice && (
                            <DropdownMenuItem variant="destructive" onSelect={() => handleDeleteNotice(n)} className="cursor-pointer gap-3 rounded-lg py-2.5 text-[0.9375rem]">
                              <Trash2 /> মুছে ফেলুন
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {notices.length > 4 && (
              <Btn v="q" size="sm" className="-ml-2.5" onClick={() => setShowAllNotices((v) => !v)}>
                {showAllNotices ? "কম দেখুন" : `আরও ${bn(notices.length - 4)}টি দেখুন`}
              </Btn>
            )}
          </section>
        )}
      </div>

      {showNoticeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onKeyDown={(e) => e.key === "Escape" && setShowNoticeModal(false)}>
          <div role="dialog" aria-modal="true" aria-label="ঘোষণা পাঠান" className="w-full max-w-lg rounded-2xl p-6">
            <h2 className="k-h2">ঘোষণা পাঠান</h2>
            <p className="k-sub">বেছে নেওয়া ব্যাচের ট্রেইনি ও ইনস্ট্রাক্টর তাঁদের নোটিশে দেখবেন।</p>
            <form onSubmit={handleBroadcastNotice} className="mt-4 space-y-4">
              <Field label="শিরোনাম" required>
                <input
                  type="text"
                  required
                  autoFocus
                  maxLength={200}
                  value={noticeForm.title}
                  onChange={(e) => setNoticeForm({ ...noticeForm, title: e.target.value })}
                  placeholder="যেমন: সেশন ০২-এর আগে মাখরাজ শিট পড়ে আসুন"
                  className="k-inp"
                />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="কারা পাবেন">
                  <select value={noticeForm.track} onChange={(e) => setNoticeForm({ ...noticeForm, track: e.target.value })} className="k-inp">
                    <option value="all">সব ব্যাচ</option>
                    <option value="TOT-MEN">পুরুষ ব্যাচ</option>
                    <option value="TOT-WOMEN-014">নারী ব্যাচ ০১৪</option>
                    <option value="TOT-WOMEN">নারী ব্যাচ</option>
                  </select>
                </Field>
                <Field label="গুরুত্ব">
                  <select value={noticeForm.priority} onChange={(e) => setNoticeForm({ ...noticeForm, priority: e.target.value })} className="k-inp">
                    <option value="normal">সাধারণ</option>
                    <option value="important">জরুরি</option>
                    <option value="urgent">অতি জরুরি</option>
                  </select>
                </Field>
              </div>
              <Field label="বিস্তারিত" required>
                <textarea required rows={4} maxLength={5000} value={noticeForm.content} onChange={(e) => setNoticeForm({ ...noticeForm, content: e.target.value })} className="k-inp" />
              </Field>
              <label className="flex cursor-pointer items-center gap-2.5">
                <input type="checkbox" checked={noticeForm.isPinned} onChange={(e) => setNoticeForm({ ...noticeForm, isPinned: e.target.checked })} className="size-[18px]" />
                তালিকার ওপরে পিন করে রাখুন
              </label>
              <div className="flex justify-end gap-2.5 pt-1">
                <Btn onClick={() => setShowNoticeModal(false)}>বাতিল</Btn>
                <Btn v="p" type="submit" disabled={savingNotice}>
                  {savingNotice ? "পাঠানো হচ্ছে…" : "ঘোষণা পাঠান"}
                </Btn>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
