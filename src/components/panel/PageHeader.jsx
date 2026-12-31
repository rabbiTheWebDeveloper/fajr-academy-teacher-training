"use client";

import PushBell from "@/components/push/PushBell";
import { usePanelChrome } from "./PanelContext";

/** Top of every panel screen: title, one line of context, the page's actions and the bell. */
export default function PageHeader({ title, sub, actions, children }) {
  const { pushTopics, pushSetupHint } = usePanelChrome();
  return (
    <header className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
      <div className="min-w-0 flex-1 sm:flex-none">
        <h1 className="k-h1">{title}</h1>
        {sub && <p className="text-[0.9375rem] text-ink-2">{sub}</p>}
      </div>
      {pushTopics && (
        <div className="empty:hidden sm:order-last">
          <PushBell variant="panel" topics={pushTopics} showWhenUnconfigured={pushSetupHint} />
        </div>
      )}
      {actions && <div className="flex w-full flex-wrap items-center gap-2.5 max-sm:has-[>.ic:only-child]:w-auto max-sm:[&>*:not(.ic)]:flex-1 sm:ml-auto sm:w-auto">{actions}</div>}
      {children}
    </header>
  );
}
