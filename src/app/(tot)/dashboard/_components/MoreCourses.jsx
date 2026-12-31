import { Btn, Chip, Note } from "@/components/kit";
import { TriangleAlert } from "lucide-react";
import { checkoutHref, formatAmount } from "../../_shared/format";

/** Published courses the trainee doesn't have yet, with the button that leads to the checkout. */
export default function MoreCourses({ courses, error, pendingIds = [] }) {
  if (error) {
    return (
      <Note tone="a" icon={TriangleAlert} className="mt-8">
        অন্য কোর্সের তালিকা এখন দেখানো যাচ্ছে না। কিছুক্ষণ পর পেজটি রিফ্রেশ করুন।
      </Note>
    );
  }
  if (courses.length === 0) return null;
  return (
    <section className="mt-9">
      <h2 className="k-h2 mb-3">আরও কোর্স</h2>
      <div className="k-card divide-y divide-line-2">
        {courses.map((c) => {
          const pending = pendingIds.includes(c.courseId);
          const closed = c.status === "Closed";
          const hasFee = c.fee != null && Number.isFinite(Number(c.fee));
          const facts = [[c.orientationDate, c.orientationTime].filter(Boolean).join(", "), c.routine, c.instructor].filter(Boolean);
          return (
            <article key={c.courseId} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-5 sm:px-6">
              <div className="min-w-0 flex-[1_1_20rem]">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <h3 className="k-h3">{c.name}</h3>
                  {pending ? <Chip tone="a">পেমেন্ট বাকি</Chip> : closed ? <Chip>ভর্তি বন্ধ</Chip> : c.status === "Upcoming" ? <Chip tone="b">শিগগিরই শুরু</Chip> : <Chip tone="g">ভর্তি চলছে</Chip>}
                </div>
                {c.summary && <p className="k-sub mt-1 max-w-2xl">{c.summary}</p>}
                {facts.map((f) => (
                  <p key={f} className="k-sub mt-0.5">
                    {f}
                  </p>
                ))}
              </div>
              <div className="flex items-center gap-4 max-sm:w-full max-sm:justify-between">
                {hasFee && (
                  <span className="leading-tight sm:text-right">
                    {Number(c.regularFee) > Number(c.fee) && <s className="k-meta block">{formatAmount(c.regularFee, c.currency)}</s>}
                    <b className="text-xl font-bold">{formatAmount(c.fee, c.currency)}</b>
                  </span>
                )}
                {!closed && (
                  <Btn v="gold" href={checkoutHref(c.courseId)}>
                    {pending ? "পেমেন্ট শেষ করুন" : "ভর্তি হোন"}
                  </Btn>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
