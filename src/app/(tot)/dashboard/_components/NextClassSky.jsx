"use client";

import { Video } from "lucide-react";
import Horizon from "@/components/kit/Horizon";
import { Btn } from "@/components/kit";
import { courseShort } from "@/lib/batch";
import { clock, courseHorizon, dayPartIn, ordinal, relDay, untilText } from "@/lib/horizon";
import { nextEvent, sessionState } from "../../_shared/schedule";
import { usableLink } from "../../_shared/format";

/** "আজ রাতে আপনার ২য় ক্লাস": when the next class is, how long is left, and the button to join it. */
export default function NextClassSky({ user, course, courses, onCourse, now }) {
  const { stops, progress, sessions } = courseHorizon(course, now);
  const event = nextEvent(course, now);
  const live = event ? sessionState(event.when, now, event.statusOverride) === "live" : false;
  const number = event ? sessions.findIndex((s) => s.key === event.key) + 1 : 0;
  const what = event?.kind === "orientation" ? "ওরিয়েন্টেশন ক্লাস" : number ? `${ordinal(number)} ক্লাস` : "ক্লাস";
  const at = event?.when.at;
  const day = event ? relDay(at, now) : "";
  const headline = !event
    ? sessions.length && sessions.every((s) => s.state === "held")
      ? "আপনার সব ক্লাস শেষ হয়েছে"
      : "পরের ক্লাসের তারিখ শিগগিরই জানানো হবে"
    : live
      ? `আপনার ${what} এখন চলছে`
      : `${day === "আজ" && event.when.hasTime ? `আজ ${dayPartIn(at)}` : day} আপনার ${what}`;
  const title = event?.module?.title || course.name;
  const meet = event ? usableLink(event.meetLink) || usableLink(course.meetLink) : "";

  return (
    <Horizon
      stops={stops}
      progress={progress}
      arc={(w, h, narrow) => (narrow ? {} : { x0: w * 0.48, x1: w - 90, rise: h * 0.5, sun: 22, glow: 76 })}
      className="min-h-[470px] sm:min-h-[340px] lg:min-h-[380px]"
    >
      <div className="relative z-[1] max-w-[500px] p-5 sm:p-8 lg:px-9">
        {courses.length > 1 && (
          <div className="k-seg mb-4" role="tablist" aria-label="কোর্স">
            {courses.map((c) => (
              <button key={c.courseId} type="button" role="tab" aria-selected={c.courseId === course.courseId} className={c.courseId === course.courseId ? "on" : ""} onClick={() => onCourse(c.courseId)}>
                {courseShort(c)}
              </button>
            ))}
          </div>
        )}
        <p>আসসালামু আলাইকুম, {user.fullName}</p>
        <h1 className="mt-1.5 text-[1.625rem] font-bold leading-[1.3] sm:text-[2.125rem]">{headline}</h1>
        <p className="mt-1.5">{[title, event && !live && event.when.hasTime && clock(at)].filter(Boolean).join(", ")}</p>
        {event && (
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3">
            {meet && (
              <Btn v="gold" size="lg" icon={Video} href={meet} external>
                ক্লাসে যোগ দিন
              </Btn>
            )}
            {!live && event.when.hasTime && (
              <div className="leading-tight">
                <div className="text-sm">শুরু হতে</div>
                <div className="text-xl font-bold">{untilText(at - now)}</div>
              </div>
            )}
          </div>
        )}
        {event && !meet && <p className="mt-3 text-sm">ক্লাসের আগে যোগ দেওয়ার লিংক এখানে আসবে।</p>}
      </div>
    </Horizon>
  );
}
