import Link from "next/link";
import PortalHeader from "./PortalHeader";
import { TOTBottomNav } from "./TOTNavClient";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { getSessionUser } from "@/lib/auth";
import { TRAINEE_ROLES } from "@/lib/roles";
import { bn } from "@/components/kit";
import { HELPLINE } from "./_shared/format";

export const metadata = {
  title: "TOT লার্নিং পোর্টাল ও ড্যাশবোর্ড | ফজর একাডেমি",
  description: "ফজর একাডেমি ট্রেনিং অফ ট্রেইনার্স (TOT) অফিসিয়াল শিক্ষক প্রশিক্ষণ ও ক্যারিয়ার পোর্টাল।",
};

// Staff who open the trainee pages get a shortcut back to their own panel; trainees don't.
const STAFF_PANEL = {
  admin: { href: "/admin", label: "অ্যাডমিন প্যানেল" },
  "super-admin": { href: "/admin", label: "অ্যাডমিন প্যানেল" },
  instructor: { href: "/instructor", label: "ইনস্ট্রাক্টর প্যানেল" },
};

export default async function TOTLayout({ children }) {
  const session = await getSessionUser();
  const role = session?.role || "";

  return (
    // Bottom padding on phones keeps the footer clear of the fixed tab bar.
    <div className="flex min-h-screen flex-col bg-canvas pb-[calc(4rem+env(safe-area-inset-bottom,0px))] text-ink antialiased lg:pb-0 print:bg-white print:pb-0">
      {/* Push notifications here are trainee ones (notices, payment, results); staff manage theirs in their panel. */}
      <PortalHeader name={session?.fullName || ""} email={session?.email || ""} isTrainee={TRAINEE_ROLES.includes(role)} staffPanel={STAFF_PANEL[role] || null} />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-10 pt-5 sm:px-5 sm:pt-7 print:max-w-none print:p-0">{children}</main>

      <footer className="border-t border-line px-4 py-5 text-sm text-ink-2 print:hidden">
        <div className="mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <p>© {bn(new Date().getFullYear())} ফজর একাডেমি</p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link href="/" className="hover:text-ink">
              ওয়েবসাইট
            </Link>
            <a href={HELPLINE.whatsapp} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-semibold text-good hover:underline">
              <WhatsAppIcon className="size-[18px]" /> হেল্পলাইন {HELPLINE.phone}
            </a>
          </div>
        </div>
      </footer>

      <TOTBottomNav />
    </div>
  );
}
