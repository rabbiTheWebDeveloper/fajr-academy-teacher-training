'use client';

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Laptop, LogOut, Monitor, RefreshCw, Smartphone, Tablet } from "lucide-react";
import CloudinaryImageUpload from "@/components/CloudinaryImageUpload";
import PageHeader from "@/components/panel/PageHeader";
import FormField from "@/components/panel/FormField";
import PasswordField from "@/components/kit/PasswordField";
import { Btn, bn } from "@/components/kit";
import { dateTime } from "@/lib/horizon";
import { AdminToast, DbErrorBanner, callApi, useConfirm, useToast } from "../../_shared/admin-ui";
import { ACTION_LABEL, PERMISSION_MODULES, permissionKey } from "@/lib/rbac";

const DEVICE_ICON = {
  desktop: Monitor,
  mobile: Smartphone,
  tablet: Tablet,
  unknown: Laptop,
};

function passwordStrength(pw) {
  if (!pw) return "";
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return ["দুর্বল", "দুর্বল", "মাঝারি", "ভালো", "শক্তিশালী"][score];
}

/** "Chrome, Windows" from a browser's user-agent text. */
function deviceName(ua = "") {
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
  const os = /iPhone|iPad/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
  return [browser, os].filter(Boolean).join(", ") || "অজানা ডিভাইস";
}

export default function AdminUserSettingClient({
  initialUser,
  access,
  initialSessions = [],
  loadError: initialLoadError = null,
}) {
  const router = useRouter();
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [user, setUser] = useState(initialUser);
  const [sessions, setSessions] = useState(initialSessions);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);

  // Profile form state
  const [profile, setProfile] = useState(() => ({
    fullName: initialUser?.fullName || access?.fullName || "",
    phone: initialUser?.phone || "",
    designation: initialUser?.designation || "",
    department: initialUser?.department || "",
    gender: initialUser?.gender || "",
    avatar: initialUser?.avatar || "",
  }));
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
    logoutOtherDevices: true,
  });
  const [savingPw, setSavingPw] = useState(false);

  // Session actions
  const [busySessionId, setBusySessionId] = useState(null);
  const [allDevices, setAllDevices] = useState(false);

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/user-setting");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.user) {
      setUser(data.user);
      setProfile({
        fullName: data.user.fullName || "",
        phone: data.user.phone || "",
        designation: data.user.designation || "",
        department: data.user.department || "",
        gender: data.user.gender || "",
        avatar: data.user.avatar || "",
      });
    }
    if (Array.isArray(data.sessions)) setSessions(data.sessions);
    setLoadError(null);
    showToast("সর্বশেষ অ্যাকাউন্ট তথ্য লোড হয়েছে।");
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (profile.fullName.trim().length < 2) {
      showToast("পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।", "error");
      return;
    }
    setSavingProfile(true);
    const { ok, data, message } = await callApi("/api/admin/user-setting", {
      method: "PATCH",
      body: profile,
    });
    setSavingProfile(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.user) {
      setUser(data.user);
      setProfile({
        fullName: data.user.fullName || "",
        phone: data.user.phone || "",
        designation: data.user.designation || "",
        department: data.user.department || "",
        gender: data.user.gender || "",
        avatar: data.user.avatar || "",
      });
    }
    showToast(message || "প্রোফাইল সফলভাবে আপডেট হয়েছে!");
    router.refresh();
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!pwForm.currentPassword) {
      showToast("বর্তমান পাসওয়ার্ড দিন।", "error");
      return;
    }
    if (pwForm.newPassword.trim().length < 6) {
      showToast("নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "error");
      return;
    }
    if (pwForm.newPassword.trim() !== pwForm.confirmPassword.trim()) {
      showToast("নতুন পাসওয়ার্ড এবং নিশ্চিতকরণ পাসওয়ার্ড মেলেনি।", "error");
      return;
    }

    setSavingPw(true);
    const { ok, data, message } = await callApi("/api/admin/user-setting", {
      method: "POST",
      body: {
        action: "change-password",
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword.trim(),
        confirmPassword: pwForm.confirmPassword.trim(),
        logoutOtherDevices: pwForm.logoutOtherDevices,
      },
    });
    setSavingPw(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (Array.isArray(data.sessions)) setSessions(data.sessions);
    setPwForm({ currentPassword: "", newPassword: "", confirmPassword: "", logoutOtherDevices: true });
    showToast(message || "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে!");
  };

  const handleRevokeSession = async (sessionId) => {
    setBusySessionId(sessionId);
    const { ok, data, message } = await callApi("/api/admin/user-setting", {
      method: "POST",
      body: { action: "revoke-session", sessionId },
    });
    setBusySessionId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (Array.isArray(data.sessions)) setSessions(data.sessions);
    showToast(message || "সেশন বন্ধ করা হয়েছে।");
  };

  const handleRevokeAllOthers = async () => {
    if (
      !(await confirm("বর্তমান ডিভাইস ছাড়া আপনার অন্যান্য সব লগইন ডিভাইস থেকে লগআউট করবেন?", {
        tone: "warning",
        title: "অন্যান্য ডিভাইস লগআউট করবেন?",
        confirmLabel: "হ্যাঁ, লগআউট করুন",
      }))
    ) {
      return;
    }
    setBusySessionId("__all__");
    const { ok, data, message } = await callApi("/api/admin/user-setting", {
      method: "POST",
      body: { action: "revoke-other-sessions" },
    });
    setBusySessionId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (Array.isArray(data.sessions)) setSessions(data.sessions);
    showToast(message);
  };

  const strength = passwordStrength(pwForm.newPassword);
  const pwMismatch = Boolean(pwForm.confirmPassword && pwForm.newPassword !== pwForm.confirmPassword);
  const otherSessionsCount = sessions.filter((s) => !s.isCurrent).length;
  const set = (key) => (value) => setProfile((prev) => ({ ...prev, [key]: value }));

  return (
    <div>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />
      <PageHeader
        title="আমার অ্যাকাউন্ট"
        sub="প্রোফাইল, পাসওয়ার্ড ও লগইন করা ডিভাইস"
        actions={<Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="আবার লোড করুন" title="আবার লোড করুন" className="ic max-sm:!flex-none" />}
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          <section className="k-card k-pad">
            <h2 className="k-h2">{user?.fullName || access?.fullName}</h2>
            <p className="k-sub mb-4">{access?.isSuper ? "সুপার অ্যাডমিন, সব কিছুর অনুমতি আছে" : access?.roleLabel}</p>
            <form onSubmit={handleSaveProfile} className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <CloudinaryImageUpload label="প্রোফাইল ছবি" value={profile.avatar} name={profile.fullName} onChange={set("avatar")} />
              </div>
              <FormField label="পুরো নাম" required minLength={2} value={profile.fullName} onChange={set("fullName")} />
              <FormField label="মোবাইল নম্বর" type="tel" placeholder="01XXXXXXXXX" value={profile.phone} onChange={set("phone")} />
              <FormField label="পদবি" value={profile.designation} onChange={set("designation")} />
              <FormField label="বিভাগ" value={profile.department} onChange={set("department")} />
              <FormField label="লগইন ইমেইল" type="email" disabled value={user?.email || access?.email || ""} onChange={() => {}} hint="ইমেইল বদলাতে সুপার অ্যাডমিনকে বলুন" />
              <FormField label="লিঙ্গ" value={profile.gender} onChange={set("gender")} options={[["", "বেছে নিন"], ["male", "পুরুষ"], ["female", "নারী"], ["other", "অন্যান্য"]]} />
              <div>
                <Btn v="p" type="submit" disabled={savingProfile}>
                  {savingProfile ? "সংরক্ষণ হচ্ছে…" : "প্রোফাইল সংরক্ষণ করুন"}
                </Btn>
              </div>
            </form>
          </section>

          <section className="k-card k-pad">
            <h2 className="k-h2 mb-4">পাসওয়ার্ড বদলান</h2>
            <form onSubmit={handleChangePassword} className="grid gap-4 sm:grid-cols-2">
              <PasswordField label="এখনকার পাসওয়ার্ড" required autoComplete="current-password" className="sm:col-span-2" value={pwForm.currentPassword} onChange={(v) => setPwForm({ ...pwForm, currentPassword: v })} />
              <PasswordField label="নতুন পাসওয়ার্ড" required minLength={6} autoComplete="new-password" hint={strength ? `পাসওয়ার্ডটি ${strength}` : "কমপক্ষে ৬ অক্ষর"} value={pwForm.newPassword} onChange={(v) => setPwForm({ ...pwForm, newPassword: v })} />
              <PasswordField label="নতুন পাসওয়ার্ড আবার লিখুন" required autoComplete="new-password" error={pwMismatch ? "দুটি পাসওয়ার্ড মেলেনি" : null} value={pwForm.confirmPassword} onChange={(v) => setPwForm({ ...pwForm, confirmPassword: v })} />
              <label className="flex cursor-pointer items-center gap-3 text-[0.9375rem] sm:col-span-2">
                <input type="checkbox" checked={pwForm.logoutOtherDevices} onChange={(e) => setPwForm({ ...pwForm, logoutOtherDevices: e.target.checked })} className="size-5 accent-brand" />
                বাকি সব ডিভাইস থেকে লগআউট করুন
              </label>
              <div>
                <Btn type="submit" disabled={savingPw || pwMismatch}>
                  {savingPw ? "বদলানো হচ্ছে…" : "পাসওয়ার্ড বদলান"}
                </Btn>
              </div>
            </form>
          </section>
        </div>

        <div className="min-w-0 space-y-5">
          <section className="k-card k-pad">
            <h2 className="k-h2">লগইন করা ডিভাইস</h2>
            <p className="k-sub mb-2">চেনেন না এমন কিছু দেখলে লগআউট করে দিন।</p>
            <ul className="divide-y divide-line-2">
              {(allDevices ? sessions : sessions.slice(0, 5)).map((s) => {
                const Icon = DEVICE_ICON[s.deviceType] || DEVICE_ICON.unknown;
                return (
                  <li key={s._id} className="flex items-center gap-3.5 py-3" title={s.userAgent}>
                    <Icon className="size-5 shrink-0 text-ink-2" />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold">{deviceName(s.userAgent)}</div>
                      <div className={`text-sm ${s.isCurrent ? "text-good" : "text-ink-2"}`}>{s.isCurrent ? "এই ডিভাইস, এখন চালু" : dateTime(s.lastActive || s.createdAt)}</div>
                      {s.ipAddress && <div className="k-meta">IP {s.ipAddress}</div>}
                    </div>
                    {!s.isCurrent && (
                      <Btn size="sm" disabled={Boolean(busySessionId)} onClick={() => handleRevokeSession(s._id)}>
                        লগআউট
                      </Btn>
                    )}
                  </li>
                );
              })}
              {sessions.length === 0 && <li className="k-sub py-3">কোনো চালু ডিভাইস পাওয়া যায়নি।</li>}
            </ul>
            {sessions.length > 5 && !allDevices && (
              <button type="button" onClick={() => setAllDevices(true)} className="k-act !text-brand">
                আরও {bn(sessions.length - 5)}টি দেখুন
              </button>
            )}
            {otherSessionsCount > 0 && (
              <Btn v="d" icon={LogOut} className="mt-3" disabled={Boolean(busySessionId)} onClick={handleRevokeAllOthers}>
                বাকি সব ডিভাইস থেকে লগআউট
              </Btn>
            )}
          </section>

          {!access?.isSuper && (
            <section className="k-card k-pad">
              <h2 className="k-h2">আপনার অনুমতি</h2>
              <p className="k-sub mb-2">আরও দরকার হলে সুপার অ্যাডমিনকে বলুন।</p>
              <ul className="divide-y divide-line-2">
                {PERMISSION_MODULES.map((m) => {
                  const granted = m.actions.filter((a) => (access?.permissions || []).includes(permissionKey(m.id, a)));
                  return (
                    <li key={m.id} className={`flex items-baseline justify-between gap-3 py-2.5 text-[0.9375rem] ${granted.length ? "" : "text-ink-3"}`}>
                      <span className="flex items-center gap-2">
                        {granted.length > 0 && <Check className="size-4 text-good" />} {m.label}
                      </span>
                      <span className="k-meta text-right">{granted.map((a) => ACTION_LABEL[a]).join(", ") || "নেই"}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
