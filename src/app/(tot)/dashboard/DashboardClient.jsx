"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleCheck, Clock, Info, TriangleAlert, X } from "lucide-react";
import { AdminToast, useToast } from "@/app/(admin)/_shared/admin-ui";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Btn, Chip, Note, bn } from "@/components/kit";
import NoticeList from "../_shared/NoticeList";
import PaymentRequiredCard, { latestUnpaidAttempt } from "../_shared/PaymentRequiredCard";
import { useNow } from "../_shared/use-now";
import { nextEvent } from "../_shared/schedule";
import { evalStatusInfo, formatAmount, usableLink } from "../_shared/format";
import NextClassSky from "./_components/NextClassSky";
import CourseCard from "./_components/CourseCard";
import CourseInfo from "./_components/CourseInfo";
import MoreCourses from "./_components/MoreCourses";
import ProfileModal from "./_components/ProfileModal";

/** The course whose next class comes first; the first course when nothing is dated. */
function soonestCourseId(courses, now) {
  let best = null;
  for (const course of courses) {
    const event = nextEvent(course, now);
    if (event && (!best || event.when.at < best.at)) best = { id: course.courseId, at: event.when.at };
  }
  return best?.id || courses[0]?.courseId || "";
}

export default function DashboardClient({
  user: initialUser,
  now: serverNow,
  paid,
  courses = [],
  participants = [],
  payments = [],
  evaluation = null,
  notices = [],
  catalog = [],
  catalogError = false,
  primaryCourseId = "",
  flash = {},
}) {
  const router = useRouter();
  const profileOpen = useSearchParams().get("profile") === "1";
  const now = useNow() ?? serverNow;
  const [user, setUser] = useState(initialUser);
  const [courseId, setCourseId] = useState(() => soonestCourseId(courses, serverNow));
  const [infoOpen, setInfoOpen] = useState(false);
  const [showFlash, setShowFlash] = useState(Boolean(flash.enrolled || flash.noAccess));
  const { toast, showToast, hideToast } = useToast();

  const course = courses.find((c) => c.courseId === courseId) || courses[0] || null;
  const participant = course ? participants.find((p) => p.courseId === course.courseId) || null : null;
  const latestValid = payments.find((p) => p.status === "VALID") || null;
  const whatsapp = usableLink(course?.whatsappLink);
  const evalInfo = evaluation ? evalStatusInfo(evaluation.qualificationStatus) : null;
  const enrolledIds = courses.map((c) => c.courseId);
  const pendingIds = participants.filter((p) => !["paid", "free"].includes(p.paymentStatus) && !enrolledIds.includes(p.courseId)).map((p) => p.courseId);
  // An unpaid trainee pays for their own course in the card above the list.
  const others = catalog.filter((c) => !enrolledIds.includes(c.courseId) && (paid || c.courseId !== primaryCourseId));

  const backToHome = () => router.replace("/dashboard", { scroll: false });
  const dismissFlash = () => {
    setShowFlash(false);
    backToHome();
  };

  const closeFlash = (
    <button type="button" onClick={dismissFlash} aria-label="বন্ধ করুন" className="-m-1 cursor-pointer p-1">
      <X className="size-[18px]" />
    </button>
  );

  return (
    <div>
      {showFlash && flash.enrolled && (
        <div className={`k-note mb-4 ${paid ? "g" : "a"}`} role="status">
          {paid ? <CircleCheck aria-hidden /> : <Clock aria-hidden />}
          <div className="flex-1">
            <b className="block font-semibold">{paid ? "পেমেন্ট সফল, আপনার ভর্তি নিশ্চিত হয়েছে" : "আপনার পেমেন্ট যাচাই হচ্ছে"}</b>
            {paid
              ? latestValid
                ? `${formatAmount(latestValid.amount, latestValid.currency)} জমা হয়েছে, TrxID ${latestValid.tranId}`
                : "আপনার কোর্স চালু হয়েছে।"
              : "যাচাই শেষ হলে কোর্স নিজে থেকেই চালু হবে। কয়েক মিনিট পর পেজটি রিফ্রেশ করুন।"}
          </div>
          {closeFlash}
        </div>
      )}
      {showFlash && flash.noAccess && (
        <div className="k-note a mb-4" role="status">
          <TriangleAlert aria-hidden />
          <div className="flex-1">যে পেজটি খুলতে চেয়েছেন, সেটি দেখার অনুমতি আপনার অ্যাকাউন্টে নেই।</div>
          {closeFlash}
        </div>
      )}

      {!paid || !course ? (
        <>
          <h1 className="k-h1 mb-4">আসসালামু আলাইকুম, {user.fullName}</h1>
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
            {!paid ? (
              <PaymentRequiredCard courseId={primaryCourseId} lastAttempt={latestUnpaidAttempt(payments, primaryCourseId)} />
            ) : (
              <Note tone="b" icon={Info} title="কোর্সের তথ্য এখনো আসেনি">
                আপনার ফি জমা আছে। কিছুক্ষণ পর আবার দেখুন, তাতেও না এলে নিচের হেল্পলাইনে জানান।
              </Note>
            )}
            <NoticeList notices={notices} />
          </div>
        </>
      ) : (
        <>
          <NextClassSky user={user} course={course} courses={courses} onCourse={setCourseId} now={now} />
          <div className="mt-5 grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-6">
            <CourseCard course={course} now={now} onInfo={() => setInfoOpen(true)} />
            <div className="flex flex-col gap-5 max-lg:contents">
              <NoticeList notices={notices} limit={2} className="max-lg:order-first" />
              <section className="k-card k-pad">
                <h2 className="k-h2">ফলাফল</h2>
                {evaluation ? (
                  <div className="mt-2 flex items-center gap-4">
                    <span className="text-[2.75rem] font-bold leading-none">{bn(evaluation.totalScore)}</span>
                    <span className="min-w-0 flex-1">
                      <Chip tone={evalInfo.tone}>{evalInfo.label}</Chip>
                      <span className="mt-1 block text-sm text-ink-2">গ্রেড {evaluation.grade}, ১০০-র মধ্যে</span>
                    </span>
                    <Btn size="sm" href="/results">
                      দেখুন
                    </Btn>
                  </div>
                ) : (
                  <p className="mt-1 text-ink-2">ফাইনাল ডেমোর পর এখানে নম্বর ও সনদ পাবেন।</p>
                )}
              </section>
              {whatsapp && (
                <section className="k-card flex items-center gap-3.5 px-5 py-4">
                  <WhatsAppIcon className="size-6 shrink-0 text-good" />
                  <div className="min-w-0 flex-1">
                    <h2 className="font-semibold">ব্যাচের WhatsApp গ্রুপ</h2>
                    <p className="k-meta">প্রশ্ন থাকলে এখানে করুন</p>
                  </div>
                  <Btn size="sm" href={whatsapp} external>
                    খুলুন
                  </Btn>
                </section>
              )}
            </div>
          </div>
        </>
      )}

      <MoreCourses courses={others} error={catalogError} pendingIds={pendingIds} />

      {infoOpen && course && (
        <CourseInfo course={course} participant={participant} payment={payments.find((p) => p.status === "VALID" && p.courseId === course.courseId) || null} onClose={() => setInfoOpen(false)} />
      )}
      {profileOpen && (
        <ProfileModal
          user={user}
          onClose={backToHome}
          onSaved={(updated, message) => {
            setUser((prev) => ({ ...prev, ...updated }));
            backToHome();
            showToast(message);
          }}
        />
      )}
      <AdminToast toast={toast} onClose={hideToast} />
    </div>
  );
}
