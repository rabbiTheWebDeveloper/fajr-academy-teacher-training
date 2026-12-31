"use client";

import { useState } from "react";
import { AlertCircle, Check, Copy } from "lucide-react";
import { Btn } from "@/components/kit";

/** Copy-to-clipboard button with visible success and failure feedback. */
export default function CopyButton({ text, label = "কপি", copiedLabel = "কপি হয়েছে", iconOnly = false, title, ...rest }) {
  const [state, setState] = useState("idle"); // idle | copied | error

  const handleCopy = async () => {
    try {
      if (!text) throw new Error("nothing to copy");
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("error");
    }
    setTimeout(() => setState("idle"), 2500);
  };

  const message = state === "copied" ? copiedLabel : state === "error" ? "কপি করা যায়নি" : label;
  return (
    <Btn
      icon={state === "copied" ? Check : state === "error" ? AlertCircle : Copy}
      onClick={handleCopy}
      title={iconOnly ? (state === "idle" ? title || label : message) : title}
      aria-label={iconOnly ? title || label : undefined}
      {...rest}
      size={iconOnly ? "ic" : rest.size}
    >
      {!iconOnly && message}
    </Btn>
  );
}
