'use client';

import { useCallback, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
import { Note } from "@/components/kit";

/**
 * Success / error feedback line. Success auto-hides; errors stay until dismissed
 * or replaced, so a failure is never missed.
 */
export function useFlash(successMs = 4000) {
  const [flash, setFlash] = useState(null);
  const timer = useRef(null);

  const show = useCallback(
    (type, text) => {
      if (timer.current) clearTimeout(timer.current);
      setFlash({ type, text, at: Date.now() });
      if (type === "success") {
        timer.current = setTimeout(() => setFlash(null), successMs);
      }
    },
    [successMs]
  );

  const clear = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setFlash(null);
  }, []);

  return { flash, show, clear };
}

export function FlashMessage({ flash, onClose, className = "" }) {
  if (!flash) return null;
  const ok = flash.type === "success";
  return (
    <Note tone={ok ? "g" : "r"} icon={ok ? CheckCircle2 : AlertCircle} role={ok ? "status" : "alert"} className={className}>
      <span className="flex items-start gap-3">
        <span className="flex-1">{flash.text}</span>
        {onClose && (
          <button type="button" onClick={onClose} aria-label="বন্ধ করুন" className="mt-1 cursor-pointer opacity-70 hover:opacity-100">
            <X className="size-4" />
          </button>
        )}
      </span>
    </Note>
  );
}
