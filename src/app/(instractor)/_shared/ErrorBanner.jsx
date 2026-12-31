import { AlertTriangle } from "lucide-react";
import { Note } from "@/components/kit";

/** Page-level load error (server or client). Rendered instead of silently showing zeros. */
export default function ErrorBanner({ title = "তথ্য লোড করা যায়নি", message, children }) {
  if (!message && !children) return null;
  return (
    <Note tone="r" icon={AlertTriangle} title={title} role="alert" className="mb-5">
      {message}
      {children}
    </Note>
  );
}
