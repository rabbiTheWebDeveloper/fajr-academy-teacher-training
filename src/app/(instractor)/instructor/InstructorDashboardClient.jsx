'use client';

import { useCallback, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Copy, Loader2, Megaphone, Send, Trash2, Video } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import FormField from "@/components/panel/FormField";
import Horizon from "@/components/kit/Horizon";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Btn, Empty, Note, Who, bn } from "@/components/kit";
import { TRAINEE_PAYMENT_CHIP, batchName, batchShort } from "@/lib/batch";
import { ago, clockRange, courseHorizon, longDate, relDay } from "@/lib/horizon";
import QuickEvalModal from "../_shared/QuickEvalModal";
import ErrorBanner from "../_shared/ErrorBanner";
import { FlashMessage, useFlash } from "../_shared/Flash";
import { Toast, useConfirm, useToast } from "../_shared/feedback";
import { apiFetch } from "../_shared/api";

const BATCH_KEYS = ["TOT-MEN", "TOT-WOMEN-014"];
const isWomen = (track) => /WOMEN/i.test(track || "");
const inBatch = (track, batch) => (batch === "TOT-MEN" ? track === "TOT-MEN" : isWomen(track));
const noticeInBatch = (n, batch) => !n.track || n.track === "all" || inBatch(n.track, batch);
const SHOW_WAITING = 5;
const SHOW_NOTICES = 3;

/** The sky with the class to teach next and the buttons that start it. */
function ClassHorizon({ batch, onBatch, course, count, now, onCopy, copied }) {
  const { stops, progress, next } = courseHorizon(course, now);
  const at = next?.when?.at;
  const live = next?.state === "live";
  const day = !next ? "" : live ? "এখন চলছে" : at ? [relDay(at, now), clockRange(next.when)].filter(Boolean).join(" ") : next.dateText || "তারিখ ঠিক হয়নি";
  const whatsapp = course?.whatsappLink;

  return (
    <Horizon stops={stops} progress={progress} className="mb-5 min-h-[372px] sm:min-h-[304px]">
      <div className="relative z-[1] max-w-[440px] p-5 sm:p-7 sm:pt-6">
        <div className="k-seg" role="tablist" aria-label="ব্যাচ">
          {BATCH_KEYS.map((key) => (
            <button key={key} type="button" role="tab" aria-selected={key === batch} className={key === batch ? "on" : ""} onClick={() => onBatch(key)}>
              {batchName(key)}
            </button>
          ))}
        </div>
        <h2 className="mt-4 text-[1.375rem] font-bold leading-[1.35] sm:mt-5 sm:text-[1.6875rem]">
          {next ? next.module.title : course ? (stops.length ? "সব ক্লাস শেষ হয়েছে" : "এখনো কোনো ক্লাস ঠিক হয়নি") : "এই ব্যাচের কোর্স এখন চালু নেই"}
        </h2>
        <p className="mt-1.5 opacity-95">{[day, count != null && `${bn(count)} জন ট্রেইনি`].filter(Boolean).join(", ")}</p>
        {course && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5">
            {next?.meetLink ? (
              <>
                <Btn v="gold" icon={Video} href={next.meetLink} external>
                  ক্লাস শুরু করুন
                </Btn>
                <Btn v="sky" icon={copied ? Check : Copy} onClick={() => onCopy(next.meetLink)}>
                  {copied ? "কপি হয়েছে" : "লিংক কপি"}
                </Btn>
              </>
            ) : (
              next && (
                <Btn v="gold" icon={Video} href="/instructor/live">
                  মিট লিংক যোগ করুন
                </Btn>
              )
            )}
            {whatsapp && <Btn v="sky" size="ic" className="max-sm:hidden" icon={WhatsAppIcon} href={whatsapp} external aria-label="WhatsApp গ্রুপ খুলুন" title="WhatsApp গ্রুপ" />}
          </div>
        )}
      </div>
    </Horizon>
  );
}

export default function InstructorDashboardClient({
  instructor,
  now,
  initialBatch = "TOT-MEN",
  initialStats = null,
  courses = [],
  initialNotices = [],
  initialWaiting = null,
  loadError = null,
  noAccess = false,
}) {
  const router = useRouter();
  const [batch, setBatch] = useState(initialBatch);
  const [stats, setStats] = useState(initialStats);
  const [waiting, setWaiting] = useState(initialWaiting || []);
  const [copied, setCopied] = useState(false);
  const [evalFor, setEvalFor] = useState(null);

  const [notices, setNotices] = useState(initialNotices);
  const [allNotices, setAllNotices] = useState(false);
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [target, setTarget] = useState("batch");
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const broadcastFlash = useFlash();
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const course = courses.find((c) => c.courseId === batch) || courses.find((c) => c.track === (batch === "TOT-MEN" ? "men" : "women")) || null;
  const count = stats ? (batch === "TOT-MEN" ? stats.menCount : stats.womenCount) : null;
  const batchWaiting = waiting.filter((t) => inBatch(t.track, batch));
  const batchNotices = notices.filter((n) => noticeInBatch(n, batch));
  const canDelete = (n) => instructor.isAdmin || (n.instructorEmail && n.instructorEmail === instructor.email);

  const refreshStats = useCallback(async () => {
    try {
      const data = await apiFetch("/api/instructor/stats");
      if (data.stats) setStats(data.stats);
    } catch (err) {
      console.warn("Stats refresh failed:", err.message);
    }
  }, []);

  const handleCopyLink = async (link) => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast(`লিংক কপি করা যায়নি। নিজে কপি করুন: ${link}`, "error");
    }
  };

  // Author is taken from the session on the server.
  const handleSendAnnouncement = async (e) => {
    e.preventDefault();
    if (!title.trim() || !text.trim()) {
      broadcastFlash.show("error", "শিরোনাম ও বিস্তারিত দুটোই লিখুন।");
      return;
    }
    setIsBroadcasting(true);
    try {
      const data = await apiFetch("/api/instructor/announcements", {
        method: "POST",
        body: { title: title.trim(), content: text.trim(), track: target === "all" ? "all" : batch, priority: "normal", isPinned: false },
      });
      if (data.announcement) setNotices((list) => [data.announcement, ...list]);
      broadcastFlash.clear();
      showToast(data.message || "নোটিশ পাঠানো হয়েছে।");
      setTitle("");
      setText("");
    } catch (err) {
      broadcastFlash.show("error", err.message || "নোটিশ পাঠানো যায়নি।");
    } finally {
      setIsBroadcasting(false);
    }
  };

  const handleDeleteNotice = async (notice) => {
    if (!(await confirm(`"${notice.title}" নোটিশটি মুছে ফেলবেন?`, { tone: "danger", title: "নোটিশ মুছে ফেলবেন?" }))) return;
    setDeletingId(notice._id);
    try {
      const data = await apiFetch(`/api/instructor/announcements?id=${encodeURIComponent(notice._id)}`, { method: "DELETE" });
      setNotices((list) => list.filter((n) => n._id !== notice._id));
      showToast(data.message || "নোটিশ মুছে ফেলা হয়েছে।");
    } catch (err) {
      showToast(err.message || "নোটিশ মুছে ফেলা যায়নি।", "error");
    } finally {
      setDeletingId(null);
    }
  };

  const handleEvalSaved = (evaluation) => {
    if (!evaluation) return;
    setWaiting((list) => list.filter((t) => t._id !== evaluation.traineeId));
    refreshStats();
    router.refresh(); // menu badge
  };

  return (
    <div>
      {confirmDialog}
      <PageHeader title="আজকের ক্লাস" sub={longDate(now)} />

      {noAccess && (
        <Note tone="a" role="alert" className="mb-5">
          এই পেজটি দেখার অনুমতি আপনার অ্যাকাউন্টে নেই। প্রয়োজনে অ্যাডমিনের সাথে যোগাযোগ করুন।
        </Note>
      )}
      <ErrorBanner message={loadError} />

      <ClassHorizon
        batch={batch}
        onBatch={(key) => {
          setBatch(key);
          setCopied(false);
        }}
        course={course}
        count={count}
        now={now}
        onCopy={handleCopyLink}
        copied={copied}
      />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_440px]">
        <section className="k-card px-5 pb-1 pt-5 sm:px-6">
          <div className="flex items-start justify-between gap-3 pb-3">
            <div>
              <h2 className="k-h2">নম্বর দেওয়া বাকি</h2>
              <p className="k-sub">
                {batchName(batch)}, {bn(batchWaiting.length)} জন
              </p>
            </div>
            <Btn v="q" size="sm" href="/instructor/trainees">
              সব ট্রেইনি
            </Btn>
          </div>
          {batchWaiting.length === 0 ? (
            <Empty icon={CheckCircle2} title={initialWaiting ? "সবার নম্বর দেওয়া হয়ে গেছে" : "তালিকা লোড হয়নি"} className="border-t border-line-2 !py-9">
              {initialWaiting ? "নতুন ট্রেইনি ভর্তি হলে এখানে দেখাবে।" : "পেজটি আবার লোড করুন।"}
            </Empty>
          ) : (
            <ul>
              {batchWaiting.slice(0, SHOW_WAITING).map((t, i) => (
                <li key={t._id} className="flex items-center justify-between gap-4 border-t border-line-2 py-3">
                  <Who name={t.fullName} src={t.avatar} size={40} sub={`পেমেন্ট ${(TRAINEE_PAYMENT_CHIP[t.paymentStatus] || ["অজানা"])[0]}`} />
                  <Btn v={i === 0 ? "p" : undefined} size="sm" onClick={() => setEvalFor(t)}>
                    নম্বর দিন
                  </Btn>
                </li>
              ))}
              {batchWaiting.length > SHOW_WAITING && (
                <li className="border-t border-line-2 py-2">
                  <Btn v="q" size="sm" href="/instructor/evaluations">
                    আরও {bn(batchWaiting.length - SHOW_WAITING)} জন দেখুন
                  </Btn>
                </li>
              )}
            </ul>
          )}
          {stats && (
            <dl className="flex flex-wrap gap-x-8 gap-y-2 border-t border-line-2 py-3.5">
              {[
                ["মূল্যায়িত", `${bn(stats.totalEvaluated)} জন`],
                ["গড় নম্বর", stats.totalEvaluated ? bn(stats.avgScore) : "–"],
                ["নিয়োগের যোগ্য", `${bn(stats.hiredCount)} জন`],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="k-meta">{k}</dt>
                  <dd className="text-[1.0625rem] font-bold">{v}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <div className="space-y-5">
          <section className="k-card k-pad">
            <h2 className="k-h2 mb-3.5">নোটিশ পাঠান</h2>
            <form onSubmit={handleSendAnnouncement} className="space-y-3.5">
              <FormField label="শিরোনাম" value={title} onChange={setTitle} required maxLength={200} placeholder="ক্লাসের আগে মাখরাজ শিট পড়ে আসুন" />
              <FormField label="বিস্তারিত" rows={3} value={text} onChange={setText} required maxLength={5000} />
              <div className="flex items-center gap-3">
                <select value={target} onChange={(e) => setTarget(e.target.value)} aria-label="কোন ব্যাচে পাঠাবেন" className="k-inp flex-1">
                  <option value="batch">
                    {batchName(batch)}
                    {count != null ? `, ${bn(count)} জন` : ""}
                  </option>
                  <option value="all">সব ব্যাচ</option>
                </select>
                <Btn v="p" icon={isBroadcasting ? Loader2 : Send} spin={isBroadcasting} type="submit" disabled={isBroadcasting}>
                  {isBroadcasting ? "যাচ্ছে…" : "পাঠান"}
                </Btn>
              </div>
              <FlashMessage flash={broadcastFlash.flash} onClose={broadcastFlash.clear} />
            </form>
          </section>

          <section className="k-card px-5 pb-1 pt-5 sm:px-6">
            <h2 className="k-h2 mb-3">সাম্প্রতিক নোটিশ</h2>
            {batchNotices.length === 0 ? (
              <Empty icon={Megaphone} title="এই ব্যাচে কোনো নোটিশ নেই" className="border-t border-line-2 !py-7" />
            ) : (
              <ul>
                {(allNotices ? batchNotices : batchNotices.slice(0, SHOW_NOTICES)).map((n) => (
                  <li key={n._id} className="flex items-start gap-3 border-t border-line-2 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold leading-snug">{n.title}</div>
                      <p className="k-sub line-clamp-2 whitespace-pre-line">{n.content}</p>
                      <div className="k-meta mt-0.5">{[batchShort(n.track || "all"), n.instructorName, ago(n.createdAt, now)].filter(Boolean).join(", ")}</div>
                    </div>
                    {canDelete(n) && (
                      <button type="button" className="k-btn ic sm border-transparent text-ink-3" disabled={deletingId === n._id} onClick={() => handleDeleteNotice(n)} aria-label={`"${n.title}" মুছে ফেলুন`} title="মুছে ফেলুন">
                        {deletingId === n._id ? <Loader2 className="animate-spin" /> : <Trash2 />}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {batchNotices.length > SHOW_NOTICES && (
              <button type="button" className="k-act border-t border-line-2 !text-brand" onClick={() => setAllNotices(!allNotices)}>
                {allNotices ? "কম দেখুন" : `আরও ${bn(batchNotices.length - SHOW_NOTICES)}টি দেখুন`}
              </button>
            )}
          </section>
        </div>
      </div>

      {evalFor && <QuickEvalModal key={evalFor._id} trainee={evalFor} onClose={() => setEvalFor(null)} onSaved={handleEvalSaved} />}
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
