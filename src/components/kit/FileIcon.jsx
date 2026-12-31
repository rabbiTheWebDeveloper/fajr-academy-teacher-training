import { File, FileArchive, FileText, Film, Folder, Link2, Presentation } from "lucide-react";

// format → [icon, colour, background]
const LOOK = {
  PDF: [FileText, "var(--bad)", "var(--bad-soft)"],
  DOCX: [FileText, "var(--brand)", "var(--brand-soft)"],
  SLIDES: [Presentation, "var(--sun-ink)", "var(--sun-soft)"],
  VIDEO: [Film, "var(--good)", "var(--good-soft)"],
  DRIVE: [Folder, "var(--brand)", "var(--brand-soft)"],
  ZIP: [FileArchive, "var(--ink-2)", "var(--line-2)"],
  LINK: [Link2, "var(--brand)", "var(--brand-soft)"],
};

/** Coloured tile that tells the kind of file before its name is read. */
export default function FileIcon({ format, size = 42 }) {
  const [Icon, color, background] = LOOK[String(format || "").toUpperCase()] || [File, "var(--ink-2)", "var(--line-2)"];
  return (
    <span aria-hidden className="flex shrink-0 items-center justify-center rounded-[9px]" style={{ width: size, height: size, color, background }}>
      <Icon className="size-[21px]" />
    </span>
  );
}
