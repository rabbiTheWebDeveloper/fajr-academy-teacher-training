"use client";

import { useSyncExternalStore } from "react";
import { untilText } from "@/lib/horizon";
import { admissionState } from "./admission";

const subscribe = (tick) => {
  const id = setInterval(tick, 5000);
  return () => clearInterval(id);
};
// Whole minutes, so the line changes once a minute and not on every tick.
const thisMinute = () => Math.floor(Date.now() / 60000) * 60000;
const onServer = () => null;

/**
 * One line that says when admission closes (or opens again) and how long is left.
 * Shows nothing when the admin has set no admission dates.
 */
export default function EnrollmentCountdown({ settings = {}, className = "" }) {
  const now = useSyncExternalStore(subscribe, thisMinute, onServer);
  if (!settings.enrollmentEndDate && !settings.nextEnrollmentStartDate) return null;
  const state = now == null ? null : admissionState(settings, now);
  if (state && !state.countdownKind && state.phase !== "ended") return null;

  const left = state?.targetAt ? untilText(state.targetAt - now) : "";
  return (
    <p className={`min-h-[1.6em] ${className}`}>
      {state?.countdownKind === "ending" && (
        <>
          ভর্তি শেষ {state.endText}, <b className="font-semibold">বাকি {left}</b>
        </>
      )}
      {state?.countdownKind === "next_start" && (
        <>
          পরের ভর্তি শুরু {state.nextStartText}, <b className="font-semibold">বাকি {left}</b>
        </>
      )}
      {state?.phase === "ended" && !state.countdownKind && "এই ব্যাচের ভর্তির সময় শেষ"}
    </p>
  );
}
