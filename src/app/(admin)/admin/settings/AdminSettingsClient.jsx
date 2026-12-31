'use client';

import { useState } from "react";
import { BellRing, Building2, Check, CircleAlert, CircleCheck, Copy, CreditCard, Moon, Palette, RefreshCw, RotateCcw, Sun, Wallet, X } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import MoreMenu from "@/components/panel/MoreMenu";
import FormField from "@/components/panel/FormField";
import SaveBar from "@/components/panel/SaveBar";
import { Btn, Chip, Field, Note, bn, taka } from "@/components/kit";
import { useAdminTheme } from "../../AdminThemeContext";
import { useAdminAccess } from "../../AdminAccessContext";
import { AdminToast, DbErrorBanner, callApi, useConfirm, useToast } from "../../_shared/admin-ui";
import {
  admissionState,
  discountPercent,
  formatEnrollmentDateBn,
  normalizeEnrollmentDate,
  toDhakaInputValue,
} from "@/app/(marketing)/admission";

/** Exactly the keys PUT /api/admin/settings accepts (gateway credentials are env-only). */
const EDITABLE = [
  "siteTitle",
  "instituteName",
  "tagline",
  "officeAddress",
  "coursePrice",
  "regularCoursePrice",
  "currentBatch",
  "admissionStatus",
  "maxSeatsPerBatch",
  "certificatePrefix",
  "orientationDate",
  "orientationTime",
  "enrollmentEndDate",
  "nextEnrollmentStartDate",
  "bkashMerchantNumber",
  "nagadMerchantNumber",
  "helplinePhone",
  "supportEmail",
  "whatsappSupport",
  "whatsappCommunityGroup",
  "adminNotificationEmail",
  "registrationOpen",
  "emailNotificationEnabled",
  "defaultTheme",
];

const SECTIONS = [
  { id: "pricing", label: "ফি ও ভর্তি", icon: Wallet },
  { id: "gateway", label: "পেমেন্ট গেটওয়ে", icon: CreditCard },
  { id: "support", label: "প্রতিষ্ঠান ও সাপোর্ট", icon: Building2 },
  { id: "security", label: "নোটিফিকেশন", icon: BellRing },
  { id: "theme", label: "থিম", icon: Palette },
];

function pickEditable(source) {
  const out = {};
  for (const k of EDITABLE) if (source?.[k] !== undefined) out[k] = source[k];
  return out;
}

export default function AdminSettingsClient({ initialSettings, isDefault, gateway: initialGateway, loadError: initialLoadError }) {
  const [settings, setSettings] = useState(initialSettings || {});
  const [savedSettings, setSavedSettings] = useState(initialSettings || {}); // last saved copy, for "আগের মতো করুন"
  const [loaded, setLoaded] = useState(Boolean(initialSettings));
  const [notSavedYet, setNotSavedYet] = useState(Boolean(isDefault));
  const [gateway, setGateway] = useState(initialGateway || { mode: "sandbox", configured: false });
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [activeTab, setActiveTab] = useState("pricing");
  const [saving, setSaving] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const { confirm, confirmDialog } = useConfirm();
  const { toast, showToast, hideToast } = useToast();
  const { theme, setTheme } = useAdminTheme();
  const { can } = useAdminAccess();
  const canEdit = can("settings", "update"); // read-only roles can look but not save / reset

  const handleChange = (field, val) => {
    setSettings((prev) => ({ ...prev, [field]: val }));
  };

  const flash = (type, text) => showToast(text, type === "error" ? "error" : undefined);

  const applyServer = (data) => {
    if (data.settings) {
      setSettings(pickEditable(data.settings));
      setSavedSettings(pickEditable(data.settings));
    }
    if (data.gateway) setGateway(data.gateway);
    setLoaded(true);
    setNotSavedYet(false);
    setLoadError(null);
  };

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/settings");
    setReloading(false);
    if (!ok) {
      flash("error", message);
      return;
    }
    applyServer(data);
    flash("success", "ডাটাবেজ থেকে সর্বশেষ সেটিংস লোড হয়েছে।");
  };

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    if (!loaded) {
      flash("error", "বর্তমান সেটিংস লোড হয়নি — আগে 'আবার চেষ্টা করুন' দিয়ে সেটিংস লোড করুন, তারপর সংরক্ষণ করুন।");
      return;
    }
    setSaving(true);
    const { ok, data, message } = await callApi("/api/admin/settings", { method: "PUT", body: pickEditable(settings) });
    setSaving(false);
    if (!ok) {
      flash("error", message || "সংরক্ষণ ব্যর্থ হয়েছে");
      return;
    }
    applyServer(data);
    flash("success", message || "সেটিংস ডাটাবেসে সফলভাবে আপডেট হয়েছে!");
  };

  const handleResetDefaults = async () => {
    if (!(await confirm("আপনি কি নিশ্চিত যে সমস্ত সেটিংস ডিফল্ট মানে রিসেট করতে চান? বর্তমান সব পরিবর্তন মুছে যাবে।", { tone: "danger", title: "সেটিংস ডিফল্টে রিসেট করবেন?", confirmLabel: "হ্যাঁ, রিসেট করুন" }))) return;

    setSaving(true);
    const { ok, data, message } = await callApi("/api/admin/settings", { method: "POST", body: { action: "reset" } });
    setSaving(false);
    if (!ok) {
      flash("error", message || "রিসেট ব্যর্থ হয়েছে");
      return;
    }
    applyServer(data);
    flash("success", message || "ডিফল্ট সেটিংস সফলভাবে পুনরুদ্ধার করা হয়েছে!");
  };

  const handleCopy = async (text, fieldName) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(fieldName);
      setTimeout(() => setCopiedField(null), 2000);
    } catch {
      flash("error", "ক্লিপবোর্ডে কপি করা যায়নি — লিংকটি নিজে নির্বাচন করে কপি করুন।");
    }
  };

  const val = (k) => settings[k] ?? "";
  const field = (name) => ({ value: val(name), onChange: (v) => handleChange(name, v) });
  const changes = EDITABLE.filter((k) => String(settings[k] ?? "") !== String(savedSettings[k] ?? "")).length;
  const admission = admissionState(settings);
  const endIso = settings.enrollmentEndDate || "";
  const nextIso = settings.nextEnrollmentStartDate || "";
  const invalidOrder = Boolean(endIso && nextIso) && Date.parse(nextIso) <= Date.parse(endIso);
  const off = discountPercent(settings.coursePrice, settings.regularCoursePrice);

  const dateField = (name, label, hint) => {
    const iso = settings[name] || "";
    return (
      <Field label={label} hint={iso ? `${formatEnrollmentDateBn(iso)} (বাংলাদেশ সময়)` : hint}>
        <span className="flex gap-2">
          <input type="datetime-local" value={toDhakaInputValue(iso)} onChange={(e) => handleChange(name, normalizeEnrollmentDate(e.target.value) || "")} className="k-inp" />
          {iso && <Btn icon={X} className="ic shrink-0" onClick={() => handleChange(name, "")} aria-label={`${label}: তারিখ মুছুন`} title="তারিখ মুছুন" />}
        </span>
      </Field>
    );
  };

  const switchRow = (name, title, text) => (
    <label className="flex cursor-pointer items-start justify-between gap-5 py-3.5">
      <span>
        <span className="block font-semibold">{title}</span>
        <span className="k-sub block">{text}</span>
      </span>
      <input type="checkbox" role="switch" checked={settings[name] !== false} onChange={(e) => handleChange(name, e.target.checked)} className="mt-1 size-5 shrink-0 cursor-pointer accent-brand" />
    </label>
  );

  return (
    <div>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />
      <PageHeader
        title="সেটিংস"
        sub="ভর্তি, ফি, গেটওয়ে ও যোগাযোগের তথ্য"
        actions={
          canEdit ? (
            <MoreMenu
              className="!h-[42px] !w-[42px] max-sm:!flex-none"
              items={[
                { icon: RefreshCw, label: "আবার লোড করুন", disabled: reloading || saving, onSelect: reload },
                { icon: RotateCcw, label: "সব সেটিংস ডিফল্ট করুন", danger: true, disabled: saving || !loaded, onSelect: handleResetDefaults },
              ]}
            />
          ) : null
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />
      {!canEdit && (
        <Note tone="a" className="mb-4">
          আপনার রোলে সেটিংস শুধু দেখা যায়, বদলানো যায় না।
        </Note>
      )}
      {notSavedYet && loaded && (
        <Note tone="b" className="mb-4" title="এখনো কোনো সেটিংস সংরক্ষণ করা হয়নি">
          নিচে ডিফল্ট মান দেখানো হচ্ছে। একবার সংরক্ষণ করলে এগুলোই কার্যকর থাকবে।
        </Note>
      )}

      <div className="grid items-start gap-5 lg:grid-cols-[210px_minmax(0,1fr)]">
        <nav aria-label="সেটিংসের বিভাগ" className="flex gap-1 overflow-x-auto max-lg:-mx-4 max-lg:px-4 lg:sticky lg:top-5 lg:grid">
          {SECTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-current={activeTab === id ? "page" : undefined}
              onClick={() => setActiveTab(id)}
              className={`flex h-11 shrink-0 cursor-pointer items-center gap-3 rounded-[10px] border px-3.5 text-[0.9375rem] font-medium ${activeTab === id ? "border-line bg-surface font-semibold text-ink" : "border-transparent text-ink-2 hover:text-ink"}`}
            >
              <Icon className="size-[18px] shrink-0" /> {label}
            </button>
          ))}
        </nav>

        <form id="settings-form" onSubmit={handleSave} className="min-w-0">
          <fieldset disabled={!loaded || !canEdit} className="min-w-0 space-y-4 disabled:opacity-60">
            {activeTab === "pricing" && (
              <>
                <section className="k-card k-pad">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                      <h2 className="k-h2">ভর্তি</h2>
                      <p className="k-sub">হোমপেজ ও পেমেন্ট পেজে সাথে সাথে দেখা যাবে</p>
                    </div>
                    <Chip tone={admission.closed ? "r" : "g"}>{admission.label}</Chip>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3" role="radiogroup" aria-label="ভর্তির অবস্থা">
                    {[
                      ["open", "চালু", "সবাই আবেদন ও পেমেন্ট করতে পারবেন"],
                      ["waitlist", "ওয়েটিং লিস্ট", "হোমপেজে ওয়েটিং লিস্টের বার্তা থাকবে"],
                      ["closed", "বন্ধ", "নতুন পেমেন্ট শুরু করা যাবে না"],
                    ].map(([value, title, text]) => {
                      const on = (settings.admissionStatus || "open") === value;
                      return (
                        <label key={value} className={`cursor-pointer rounded-[10px] border p-4 ${on ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line hover:bg-sunk"}`}>
                          <span className="flex items-center gap-2.5 font-semibold">
                            <input type="radio" name="admissionStatus" checked={on} onChange={() => handleChange("admissionStatus", value)} className="size-4 accent-brand" /> {title}
                          </span>
                          <span className="k-sub mt-1 block">{text}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    {dateField("enrollmentEndDate", "ভর্তি শেষ হবে", "খালি রাখলে শেষ সময় দেখানো হবে না")}
                    {dateField("nextEnrollmentStartDate", "পরের ভর্তি শুরু", "না দিলেও চলবে, বাংলাদেশ সময় অনুযায়ী")}
                  </div>
                  {invalidOrder && (
                    <Note tone="r" role="alert" className="mt-4">
                      পরের ভর্তি শুরুর সময় এখনকার ভর্তি শেষ হওয়ার পরে দিতে হবে।
                    </Note>
                  )}
                  <div className="mt-3 border-t border-line-2 pt-1">{switchRow("registrationOpen", "রেজিস্ট্রেশন ফর্ম চালু", "বন্ধ করলে ফর্ম ও চেকআউট দুটোই বন্ধ থাকবে।")}</div>
                </section>

                <section className="k-card k-pad">
                  <h2 className="k-h2 mb-4">কোর্স ফি</h2>
                  <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    <FormField label="এখনকার ফি (টাকা)" type="number" min="0" required hint="ব্যাচে আলাদা ফি না থাকলে এটি নেওয়া হবে" {...field("coursePrice")} />
                    <FormField label="আগের ফি (টাকা)" type="number" min="0" hint="হোমপেজে কাটা দাগ দিয়ে দেখানো হবে" {...field("regularCoursePrice")} />
                    <div className="rounded-[10px] bg-sunk p-4 sm:col-span-2 xl:col-span-1">
                      <div className="k-meta">হোমপেজে যেমন দেখাবে</div>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
                        <b className="text-2xl font-bold">{taka(settings.coursePrice)}</b>
                        {off > 0 && (
                          <>
                            <s className="text-ink-3">{taka(settings.regularCoursePrice)}</s>
                            <Chip tone="g">{bn(off)}% ছাড়</Chip>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </section>

                <section className="k-card k-pad">
                  <h2 className="k-h2 mb-4">ব্যাচ</h2>
                  <div className="grid gap-4 sm:grid-cols-6">
                    <FormField label="ব্যাচের নাম" className="sm:col-span-6 xl:col-span-3" placeholder="TOT Batch 014 (September 2026)" {...field("currentBatch")} />
                    <FormField label="মোট আসন" type="number" min="0" className="sm:col-span-2 xl:col-span-1" {...field("maxSeatsPerBatch")} />
                    <FormField label="সনদ নম্বরের শুরু" className="sm:col-span-4 xl:col-span-2" placeholder="FJR-TOT-2026" {...field("certificatePrefix")} />
                    <FormField label="ওরিয়েন্টেশনের তারিখ" className="sm:col-span-3" placeholder="২০ সেপ্টেম্বর ২০২৬" {...field("orientationDate")} />
                    <FormField label="সময়" className="sm:col-span-3" placeholder="রাত ৮:০০ টা – ৯:৩০ টা" {...field("orientationTime")} />
                  </div>
                </section>
              </>
            )}

            {activeTab === "gateway" && (
              <>
                <section className="k-card k-pad">
                  <div className="mb-3 flex items-start justify-between gap-3">
                    <h2 className="k-h2">SSLCommerz</h2>
                    <Chip tone={gateway.mode === "live" ? "g" : "a"}>{gateway.mode === "live" ? "লাইভ" : "টেস্ট মোড"}</Chip>
                  </div>
                  <Note tone={gateway.configured ? "g" : "r"} icon={gateway.configured ? CircleCheck : CircleAlert} title={gateway.configured ? "গেটওয়ে যুক্ত আছে" : "গেটওয়ে যুক্ত নেই"}>
                    {gateway.configured ? "অনলাইন পেমেন্ট নিজে থেকেই যাচাই হয় এবং কোর্স চালু হয়ে যায়।" : "সার্ভারের .env ফাইলে SSLCOMMERZ_STORE_ID ও SSLCOMMERZ_STORE_PASSWORD দিন।"}
                  </Note>
                  <p className="k-sub mt-3">
                    স্টোর আইডি ও পাসওয়ার্ড নিরাপত্তার জন্য সার্ভারে থাকে, এখান থেকে বদলানো যায় না। লাইভ বা টেস্ট মোড ঠিক হয় <code>SSLCOMMERZ_IS_LIVE</code> দিয়ে।
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line-2 pt-4">
                    <div className="min-w-0">
                      <div className="font-semibold">IPN লিংক</div>
                      <code className="break-all text-sm text-ink-2">/api/payment/sslcommerz/ipn</code>
                    </div>
                    <Btn size="sm" icon={copiedField === "ipn" ? Check : Copy} onClick={() => handleCopy(`${window.location.origin}/api/payment/sslcommerz/ipn`, "ipn")}>
                      {copiedField === "ipn" ? "কপি হয়েছে" : "লিংক কপি করুন"}
                    </Btn>
                  </div>
                </section>
                <section className="k-card k-pad">
                  <h2 className="k-h2">বিকাশ ও নগদ</h2>
                  <p className="k-sub mb-4">নিজে টাকা পাঠালে ট্রেইনিরা এই নম্বরগুলো দেখবেন।</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="বিকাশ নম্বর" type="tel" {...field("bkashMerchantNumber")} />
                    <FormField label="নগদ নম্বর" type="tel" {...field("nagadMerchantNumber")} />
                  </div>
                </section>
              </>
            )}

            {activeTab === "support" && (
              <>
                <section className="k-card k-pad">
                  <h2 className="k-h2 mb-4">প্রতিষ্ঠান</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="প্রতিষ্ঠানের নাম" {...field("instituteName")} />
                    <FormField label="ওয়েবসাইটের শিরোনাম" {...field("siteTitle")} />
                    <FormField label="ট্যাগলাইন" className="sm:col-span-2" {...field("tagline")} />
                    <FormField label="ঠিকানা" className="sm:col-span-2" placeholder="ঢাকা, বাংলাদেশ" {...field("officeAddress")} />
                  </div>
                </section>
                <section className="k-card k-pad">
                  <h2 className="k-h2">যোগাযোগ</h2>
                  <p className="k-sub mb-4">ওয়েবসাইট ও ট্রেইনি পোর্টালে এগুলোই দেখানো হয়।</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <FormField label="হেল্পলাইন" type="tel" placeholder="01XXXXXXXXX" {...field("helplinePhone")} />
                    <FormField label="সাপোর্ট ইমেইল" type="email" placeholder="support@example.com" {...field("supportEmail")} />
                    <FormField label="WhatsApp চ্যাট লিংক" className="sm:col-span-2" placeholder="https://wa.me/8801XXXXXXXXX" hint="ওয়েবসাইটের WhatsApp বাটন এই লিংকে যাবে" {...field("whatsappSupport")} />
                    <FormField label="WhatsApp গ্রুপ লিংক" className="sm:col-span-2" placeholder="https://chat.whatsapp.com/…" {...field("whatsappCommunityGroup")} />
                  </div>
                </section>
              </>
            )}

            {activeTab === "security" && (
              <section className="k-card k-pad">
                <h2 className="k-h2">ইমেইল নোটিফিকেশন</h2>
                {switchRow("emailNotificationEnabled", "পেমেন্টের ইমেইল পাঠান", "পেমেন্ট যাচাই হলে ট্রেইনি নিশ্চিতকরণ ইমেইল পাবেন।")}
                <div className="border-t border-line-2 pt-4">
                  <FormField label="অফিসে জানানোর ইমেইল" type="email" placeholder="admin@example.com" hint="প্রতিটি যাচাই হওয়া পেমেন্টের খবর এই ঠিকানায় যাবে।" {...field("adminNotificationEmail")} />
                </div>
              </section>
            )}

            {activeTab === "theme" && (
              <section className="k-card k-pad">
                <h2 className="k-h2">থিম</h2>
                <p className="k-sub mb-4">বাছলেই এই ডিভাইসে বদলে যাবে। সংরক্ষণ করলে এটিই সবার ডিফল্ট হবে।</p>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    ["light", "লাইট", "দিনের আলোয় পড়তে আরাম", Sun],
                    ["dark", "ডার্ক", "রাতে বা দীর্ঘ সময় কাজের জন্য", Moon],
                  ].map(([id, title, text, Icon]) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={theme === id}
                      onClick={() => {
                        setTheme(id);
                        handleChange("defaultTheme", id);
                      }}
                      className={`flex cursor-pointer items-start gap-3.5 rounded-[10px] border p-4 text-left ${theme === id ? "border-brand bg-brand-soft ring-1 ring-brand" : "border-line hover:bg-sunk"}`}
                    >
                      <Icon className="mt-0.5 size-5 shrink-0 text-brand" />
                      <span className="flex-1">
                        <span className="block font-semibold">{title}</span>
                        <span className="k-sub block">{text}</span>
                      </span>
                      {savedSettings.defaultTheme === id && <Chip>ডিফল্ট</Chip>}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </fieldset>
          <SaveBar
            show={canEdit && loaded && (changes > 0 || notSavedYet)}
            text={changes > 0 ? `${bn(changes)}টি পরিবর্তন সংরক্ষণ হয়নি` : "ডিফল্ট মান এখনো সংরক্ষণ হয়নি"}
            saving={saving}
            form="settings-form"
            onReset={changes > 0 ? () => setSettings(savedSettings) : null}
          />
        </form>
      </div>
    </div>
  );
}
