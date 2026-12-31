"use client";

import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";

/** Form dialog (bottom sheet on phones). Clicking outside never closes it, so typed text is safe. */
export default function Modal({ title, sub, onClose, width = "max-w-lg", footer, children }) {
  const id = useId();
  const ref = useRef(null);
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    const previous = document.activeElement;
    if (!ref.current?.contains(document.activeElement)) ref.current?.focus();
    const onKey = (e) => {
      if (e.key !== "Escape" || document.querySelector('[role="alertdialog"]')) return;
      // Only the topmost dialog closes when one form opens over another.
      const open = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      if (open[open.length - 1] === ref.current) close.current?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (previous && document.contains(previous)) previous.focus?.();
    };
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0b1330]/55 p-4 max-sm:items-end max-sm:p-0">
      <div ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={id} className={`k-card flex max-h-[92dvh] w-full flex-col outline-none max-sm:rounded-b-none ${width}`}>
        <div className="flex items-start gap-4 px-5 pb-3 pt-5 sm:px-6">
          <div className="min-w-0 flex-1">
            <h2 id={id} className="k-h2">{title}</h2>
            {sub && <p className="k-sub">{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="k-btn ic sm -mr-1.5 -mt-1 border-transparent">
            <X />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-1 sm:px-6">{children}</div>
        {footer && <div className="flex justify-end gap-2.5 border-t border-line-2 px-5 py-4 sm:px-6">{footer}</div>}
      </div>
    </div>
  );
}
