"use client";

import { MoreHorizontal } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

/**
 * The "…" menu of a record: rarely used and destructive actions live here.
 * items: [{ icon, label, onSelect, danger, disabled, href }] — falsy items are skipped.
 */
export default function MoreMenu({ label = "আরও কাজ", items, className = "", children, align = "end" }) {
  const list = items.filter(Boolean);
  if (list.length === 0) return null;
  const firstDanger = list.findIndex((i) => i.danger);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {children || (
          <button type="button" aria-label={label} title={label} className={`k-btn ic sm ${className}`}>
            <MoreHorizontal />
          </button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align={align} className="min-w-52 rounded-xl p-1.5">
        {list.map((item, i) => {
          const Icon = item.icon;
          const cls = "cursor-pointer gap-3 rounded-lg py-2.5 text-[0.9375rem]";
          return (
            <span key={item.label} className="contents">
              {i > 0 && i === firstDanger && <DropdownMenuSeparator />}
              {item.href ? (
                <DropdownMenuItem asChild className={cls} disabled={item.disabled}>
                  <a href={item.href} target="_blank" rel="noopener noreferrer">
                    {Icon && <Icon />} {item.label}
                  </a>
                </DropdownMenuItem>
              ) : (
                <DropdownMenuItem variant={item.danger ? "destructive" : "default"} disabled={item.disabled} onSelect={item.onSelect} className={cls}>
                  {Icon && <Icon />} {item.label}
                </DropdownMenuItem>
              )}
            </span>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
