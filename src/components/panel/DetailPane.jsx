"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

const WIDE = "(min-width: 1280px)";

/** true once we know the screen has room for a panel beside the list (null before that). */
export function useWide() {
  const [wide, setWide] = useState(null);
  useEffect(() => {
    const mq = window.matchMedia(WIDE);
    const sync = () => setWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return wide;
}

/**
 * The selected record. Beside the list on wide screens; on phones and tablets it slides over the
 * page (bottom sheet under 640px, see panel-theme.css) and only while `open` is true.
 */
export default function DetailPane({ open, onClose, label, children }) {
  const wide = useWide();
  const ref = useRef(null);
  const overlay = wide === false;

  useEffect(() => {
    if (!overlay || !open) return undefined;
    const previous = document.activeElement;
    ref.current?.focus();
    const onKey = (e) => {
      // A confirm dialog on top handles its own Escape.
      if (e.key === "Escape" && !document.querySelector('[role="alertdialog"]')) onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && document.contains(previous)) previous.focus?.();
    };
  }, [overlay, open, onClose]);

  if (wide === null) return null;
  if (wide) {
    return (
      <aside aria-label={label} className="k-card k-pad sticky top-5 max-h-[calc(100dvh-2.5rem)] overflow-y-auto">
        {children}
      </aside>
    );
  }
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className="k-card k-pad relative max-h-[92dvh] w-full max-w-lg overflow-y-auto outline-none">
        <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="k-btn ic sm absolute right-3 top-3 z-10 border-transparent">
          <X />
        </button>
        {children}
      </div>
    </div>
  );
}
