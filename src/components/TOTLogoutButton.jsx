"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { AdminToast, useConfirm, useToast } from "@/app/(admin)/_shared/admin-ui";
import { forgetPushOnThisDevice } from "@/components/push/usePushNotifications";
import { Btn } from "@/components/kit";

/**
 * Logs out with a POST to /api/auth/logout (never a prefetchable GET link), then goes to /login.
 * If the request fails the user stays signed in and is told so. Render `dialog` outside any
 * sticky / transformed box so the question covers the whole screen.
 */
export function useLogout() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const logout = async () => {
    if (loading) return;
    const sure = await confirm("আবার ঢুকতে ইমেইল বা মোবাইল নম্বর আর পাসওয়ার্ড লাগবে।", { title: "লগআউট করবেন?", confirmLabel: "লগআউট করুন" });
    if (!sure) return;
    setLoading(true);
    try {
      await forgetPushOnThisDevice(); // stop this account's notifications on this device
      const res = await fetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      router.replace("/login");
      router.refresh();
    } catch (err) {
      console.error("Logout error:", err);
      setLoading(false);
      showToast("লগআউট করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।", "error");
    }
  };

  const dialog = (
    <>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />
    </>
  );
  return { logout, loading, dialog };
}

export default function TOTLogoutButton({ className }) {
  const { logout, loading, dialog } = useLogout();
  return (
    <>
      <Btn v="d" icon={LogOut} onClick={logout} disabled={loading} className={className}>
        {loading ? "লগআউট হচ্ছে…" : "লগআউট"}
      </Btn>
      {dialog}
    </>
  );
}
