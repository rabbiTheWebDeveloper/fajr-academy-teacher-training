import { Check, X } from "lucide-react";

/** Marker of one session on the course line: gold tick = held, blue ring = next / now, hollow = ahead. */
export function StopDot({ state, line = true }) {
  const look =
    state === "held"
      ? "bg-sun text-[#2a1c00]"
      : state === "now"
        ? "border-[8px] border-brand bg-surface"
        : state === "cancelled"
          ? "bg-line text-ink-3"
          : "border-2 border-[#a9b4cb] bg-surface";
  const Icon = state === "held" ? Check : state === "cancelled" ? X : null;
  return (
    <span aria-hidden className="flex w-[26px] shrink-0 flex-col items-center self-stretch">
      <span className={`flex size-[26px] shrink-0 items-center justify-center rounded-full ${look}`}>{Icon && <Icon className="size-4" strokeWidth={3} />}</span>
      {line && <span className="w-0.5 flex-1 bg-line" />}
    </span>
  );
}

/** Which marker a session gets; `current` is the running or next session. */
export const stopState = (state, current) => (state === "held" || state === "cancelled" ? state : current ? "now" : "ahead");
