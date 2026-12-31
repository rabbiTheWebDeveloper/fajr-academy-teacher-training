'use client';

import React, { useState } from "react";
import { BookPlus, GraduationCap, KeyRound, Phone, Plus, Power, PowerOff, RefreshCw, Trash2, Users } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import DetailPane from "@/components/panel/DetailPane";
import Modal from "@/components/panel/Modal";
import { Avatar, Btn, Chip, Empty, Field, KV, Note, SearchBox, Tabs, Who, bn, taka } from "@/components/kit";
import { TRAINEE_PAYMENT_CHIP, batchName, batchShort } from "@/lib/batch";
import { quranLabel } from "@/lib/applicant";
import { dateTime } from "@/lib/horizon";
import { useAdminAccess } from "../../AdminAccessContext";
import {
  AdminToast,
  DbErrorBanner,
  GeneratedPasswordBox,
  TOT_ROLE_OPTIONS,
  callApi,
  isWomenTrack,
  useConfirm,
  useToast,
  whatsappHref,
} from "../../_shared/admin-ui";
import EnrolmentManager from "../../_shared/EnrolmentManager";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";

const EMPTY_FORM = {
  fullName: "",
  email: "",
  phone: "",
  password: "",
  role: "teacher",
  track: "TOT-MEN",
  gender: "male",
  paymentStatus: "pending",
  designation: "",
};

const ROLE_SHORT = Object.fromEntries(TOT_ROLE_OPTIONS.map((r) => [r.value, r.label.split(" (")[0]]));

const PAYMENT_LABEL = { paid: "পরিশোধিত", pending: "বাকি", failed: "ব্যর্থ", free: "ফ্রি" };

const owes = (u) => u.paymentStatus === "pending" || u.paymentStatus === "failed" || !u.paymentStatus;
const VIEWS = [
  { id: "all", label: "সবাই", test: () => true },
  { id: "due", label: "পেমেন্ট বাকি", test: owes },
  { id: "paid", label: "পরিশোধিত", test: (u) => !owes(u) },
  { id: "nocourse", label: "কোর্সে নেই", test: (u) => !u.enrolmentCount },
  { id: "off", label: "অ্যাকাউন্ট বন্ধ", test: (u) => u.isActive === false },
];

function paymentConfirmText(user, next) {
  if (next === "paid") {
    return `"${user.fullName}"-এর পেমেন্ট “পরিশোধিত” করবেন?\n\nকোর্স ফি-এর একটি ম্যানুয়াল পেমেন্ট রেকর্ড তৈরি হবে এবং ট্রেইনির কোর্স চালু হবে। আগে যাচাই হওয়া পেমেন্ট থাকলে সেটিই ব্যবহার হবে।`;
  }
  if (next === "free") {
    return `"${user.fullName}"-কে ফ্রি অ্যাক্সেস দেবেন?\n\nকোনো পেমেন্ট রেকর্ড তৈরি হবে না, কোর্স চালু থাকবে।`;
  }
  if (user.paymentStatus === "paid") {
    return `"${user.fullName}"-এর পেমেন্ট স্ট্যাটাস “${PAYMENT_LABEL[next]}” করবেন?\n\nএতে এই ট্রেইনির যাচাইকৃত পেমেন্ট থেকে পাওয়া কোর্স এনরোলমেন্ট বন্ধ হয়ে যাবে।`;
  }
  return `"${user.fullName}"-এর পেমেন্ট স্ট্যাটাস “${PAYMENT_LABEL[next]}” করবেন?`;
}

/**
 * Admin → TOT trainees (TotModel, collection "tots"): everyone who registers / pays.
 * Instructors and admin accounts are separate models with their own screens.
 */
export default function AdminTotsClient({ initialTots, courses = [], loadError: initialLoadError }) {
  const [users, setUsers] = useState(initialTots || []);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [trackFilter, setTrackFilter] = useState("all");
  const [view, setView] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [paneOpen, setPaneOpen] = useState(false); // phones: the detail sheet is open
  const [busyId, setBusyId] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [enrolFor, setEnrolFor] = useState(null); // trainee whose course enrolments are open
  const { can, isSuper } = useAdminAccess();
  const canCreate = can("tots", "create");
  const canUpdate = can("tots", "update");
  // Deleting a trainee is super-admin only (isSuper); the API enforces it too.
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [createdInfo, setCreatedInfo] = useState(null); // { email, password } shown once
  const [resetInfo, setResetInfo] = useState(null); // { name, email, password } shown once

  const replaceUser = (updated) => setUsers((prev) => prev.map((u) => (u._id === updated._id ? { ...u, ...updated } : u)));

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/tots");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setUsers(data.tots || []);
    setLoadError(null);
    showToast(`${(data.tots || []).length} জন ট্রেইনির সর্বশেষ তথ্য লোড হয়েছে।`);
  };

  const closeCreateModal = () => {
    setShowCreateModal(false);
    setCreateForm(EMPTY_FORM);
    setCreateError("");
    setCreatedInfo(null);
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    const { ok, data, message } = await callApi("/api/admin/tots", { method: "POST", body: createForm });
    setCreating(false);

    if (!ok) {
      setCreateError(message);
      showToast(message, "error");
      return;
    }
    if (data.tot) setUsers((prev) => [data.tot, ...prev.filter((u) => u._id !== data.tot._id)]);
    showToast(message || "ট্রেইনি সফলভাবে তৈরি হয়েছে!");
    if (data.generatedPassword) {
      setCreatedInfo({ email: data.tot?.email || createForm.email, password: data.generatedPassword });
    } else {
      closeCreateModal();
    }
  };

  const patchUser = async (user, body, successText) => {
    setBusyId(user._id);
    const { ok, data, message } = await callApi("/api/admin/tots", { method: "PATCH", body: { id: user._id, ...body } });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return null;
    }
    if (data.tot) replaceUser(data.tot);
    showToast(successText || message || "ট্রেইনির তথ্য আপডেট হয়েছে।");
    return data;
  };

  const handleChangeRole = async (user, nextRole) => {
    if (nextRole === user.role) return;
    const from = ROLE_SHORT[user.role] || user.role;
    const to = ROLE_SHORT[nextRole] || nextRole;
    if (!(await confirm(`"${user.fullName}"-এর রোল ${from} থেকে ${to} করবেন?`, { title: "রোল পরিবর্তন করবেন?", confirmLabel: "হ্যাঁ, পরিবর্তন করুন" }))) return;
    patchUser(user, { role: nextRole }, `রোল পরিবর্তন হয়েছে: ${to}`);
  };

  const handleChangePayment = async (user, next) => {
    if (next === user.paymentStatus) return;
    if (!(await confirm(paymentConfirmText(user, next), { tone: next === "paid" ? "primary" : "warning", title: "পেমেন্ট স্ট্যাটাস পরিবর্তন করবেন?" }))) return;
    patchUser(user, { paymentStatus: next });
  };

  const handleToggleActive = async (user) => {
    const next = user.isActive === false;
    const text = next
      ? `"${user.fullName}"-এর অ্যাকাউন্ট আবার চালু করবেন?`
      : `"${user.fullName}"-এর অ্যাকাউন্ট বন্ধ করবেন? চালু না করা পর্যন্ত তিনি লগইন করতে পারবেন না।`;
    if (!(await confirm(text, { tone: next ? "primary" : "warning", title: next ? "অ্যাকাউন্ট চালু করবেন?" : "অ্যাকাউন্ট বন্ধ করবেন?", confirmLabel: next ? "চালু করুন" : "বন্ধ করুন" }))) return;
    patchUser(user, { isActive: next }, next ? "অ্যাকাউন্ট চালু হয়েছে।" : "অ্যাকাউন্ট বন্ধ হয়েছে।");
  };

  const handleResetPassword = async (user) => {
    if (!(await confirm(`"${user.fullName}"-এর জন্য নতুন পাসওয়ার্ড তৈরি করবেন?\n\nপুরনো পাসওয়ার্ড আর কাজ করবে না।`, { tone: "warning", title: "নতুন পাসওয়ার্ড তৈরি করবেন?", confirmLabel: "হ্যাঁ, তৈরি করুন" }))) return;
    const data = await patchUser(user, { resetPassword: true }, "নতুন পাসওয়ার্ড তৈরি হয়েছে।");
    if (data?.generatedPassword) setResetInfo({ name: user.fullName, email: user.email, password: data.generatedPassword });
  };

  const handleDeleteUser = async (user) => {
    if (
      !(await confirm(
        `"${user.fullName}" (${user.email}) অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলবেন?\n\nএর সাথে তার কোর্স এনরোলমেন্ট, মূল্যায়ন ও লগইন সেশন মুছে যাবে। পেমেন্ট রেকর্ড আর্থিক হিসাবের জন্য রাখা হবে।`,
        { tone: "danger", title: "ট্রেইনি অ্যাকাউন্ট মুছে ফেলবেন?" }
      ))
    )
      return;
    setBusyId(user._id);
    const { ok, message } = await callApi(`/api/admin/tots?id=${encodeURIComponent(user._id)}`, { method: "DELETE" });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setUsers((prev) => prev.filter((u) => u._id !== user._id));
    showToast(message || "ট্রেইনি মুছে ফেলা হয়েছে।");
  };

  const q = search.trim().toLowerCase();
  const filtered = users.filter((u) => {
    const matchesSearch =
      !q ||
      (u.fullName || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q) ||
      (u.tranId || "").toLowerCase().includes(q);
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesTrack =
      trackFilter === "all"
        ? true
        : trackFilter === "men"
        ? u.track === "TOT-MEN"
        : trackFilter === "women"
        ? isWomenTrack(u.track)
        : !u.track;
    return matchesSearch && matchesRole && matchesTrack && VIEWS.find((v) => v.id === view).test(u);
  });
  const selected = filtered.find((u) => u._id === selectedId) || filtered[0] || null;
  const filtering = Boolean(q) || roleFilter !== "all" || trackFilter !== "all" || view !== "all";
  const clearFilters = () => {
    setSearch("");
    setRoleFilter("all");
    setTrackFilter("all");
    setView("all");
  };

  /** Everything about one trainee, with every action spelled out. */
  const renderDetail = (u) => {
    const busy = busyId === u._id;
    const active = u.isActive !== false;
    const wa = whatsappHref(u.phone);
    return (
      <>
        <div className="flex items-center gap-3.5 pr-10 xl:pr-0">
          <Avatar name={u.fullName} src={u.avatar} size={50} />
          <div className="min-w-0">
            <h2 className="k-h2 wrap-break-word">{u.fullName}</h2>
            <p className="k-sub">{batchName(u.track)}</p>
          </div>
        </div>
        {(u.phone || wa) && (
          <div className="mt-4 flex flex-wrap gap-2">
            {u.phone && (
              <Btn size="sm" icon={Phone} href={`tel:${u.phone}`}>
                কল করুন
              </Btn>
            )}
            {wa && (
              <Btn size="sm" icon={WhatsAppIcon} href={wa} external>
                WhatsApp
              </Btn>
            )}
          </div>
        )}
        <div className="mt-3">
          <KV k="ফোন">{u.phone}</KV>
          <KV k="ইমেইল">{u.email}</KV>
          {u.tranId && <KV k="TrxID">{u.tranId}</KV>}
          {u.paymentStatus === "paid" && <KV k="পরিশোধ করেছেন">{taka(u.paidAmount)}</KV>}
          <KV k="কোর্স">{u.enrolmentCount ? `${bn(u.enrolmentCount)}টি চালু` : "কোনো কোর্সে নেই"}</KV>
          <KV k={u.enrolledAt ? "ভর্তির তারিখ" : "রেজিস্ট্রেশন"}>{dateTime(u.enrolledAt || u.createdAt, { time: false })}</KV>
          {u.quranSkill && <KV k="কুরআন তিলাওয়াত">{quranLabel(u.quranSkill)}</KV>}
          {u.education && <KV k="শিক্ষা">{u.education}</KV>}
        </div>

        {owes(u) && (
          <Note tone={u.paymentStatus === "failed" ? "r" : "a"} className="mt-4" title={u.paymentStatus === "failed" ? "পেমেন্ট ব্যর্থ হয়েছে" : "পেমেন্ট যাচাই বাকি"}>
            যাচাই করলে কোর্স নিজে থেকেই চালু হবে।
            {can("payments") && (
              <div className="mt-2.5">
                <Btn v="p" size="sm" href={`/admin/payments?tab=all&q=${encodeURIComponent(u.phone || u.email)}`}>
                  পেমেন্ট দেখুন
                </Btn>
              </div>
            )}
          </Note>
        )}

        <div className="mt-4 grid grid-cols-2 gap-3">
          <Field label="পেমেন্ট">
            <select value={u.paymentStatus || "pending"} disabled={busy || !canUpdate} onChange={(e) => handleChangePayment(u, e.target.value)} className="k-inp">
              {Object.entries(PAYMENT_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="রোল">
            <select value={u.role || "teacher"} disabled={busy || !canUpdate} onChange={(e) => handleChangeRole(u, e.target.value)} className="k-inp">
              {TOT_ROLE_OPTIONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {ROLE_SHORT[r.value]}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <h3 className="k-h3 mb-1 mt-5">অ্যাকাউন্ট</h3>
        <button type="button" className="k-act" onClick={() => setEnrolFor(u)}>
          {u.enrolmentCount ? <GraduationCap /> : <BookPlus />} {u.enrolmentCount ? "কোর্স ও সনদ দেখুন" : "কোর্সে ভর্তি করুন"}
        </button>
        {canUpdate && (
          <>
            <button type="button" className="k-act" disabled={busy} onClick={() => handleResetPassword(u)}>
              <KeyRound /> পাসওয়ার্ড রিসেট করুন
            </button>
            <button type="button" className="k-act" disabled={busy} onClick={() => handleToggleActive(u)}>
              {active ? <PowerOff /> : <Power />} {active ? "অ্যাকাউন্ট বন্ধ করুন" : "অ্যাকাউন্ট চালু করুন"}
            </button>
          </>
        )}
        {isSuper && (
          <button type="button" className="k-act d" disabled={busy} onClick={() => handleDeleteUser(u)}>
            <Trash2 /> ট্রেইনি মুছে ফেলুন
          </button>
        )}
      </>
    );
  };

  const set = (key) => (e) => setCreateForm({ ...createForm, [key]: e.target.value });
  const cols = "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.6fr)_minmax(0,0.8fr)_104px_64px_56px]";

  return (
    <div aria-busy={reloading}>
      {confirmDialog}
      {enrolFor && (
        <EnrolmentManager
          mode="trainee"
          subject={enrolFor}
          courses={courses}
          onClose={() => setEnrolFor(null)}
          onChanged={(count) => setUsers((prev) => prev.map((u) => (u._id === enrolFor._id && u.enrolmentCount !== count ? { ...u, enrolmentCount: count } : u)))}
          showToast={showToast}
          confirm={confirm}
        />
      )}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="ট্রেইনি"
        sub={`${bn(users.length)} জন, পুরুষ ${bn(users.filter((u) => u.track === "TOT-MEN").length)} ও নারী ${bn(users.filter((u) => isWomenTrack(u.track)).length)}`}
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="তালিকা আবার লোড করুন" title="তালিকা আবার লোড করুন" className="ic max-sm:!flex-none" />
            {canCreate && (
              <Btn v="p" icon={Plus} onClick={() => setShowCreateModal(true)}>
                নতুন ট্রেইনি
              </Btn>
            )}
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <Tabs label="ট্রেইনির অবস্থা" value={view} onChange={setView} items={VIEWS.map((v) => ({ id: v.id, label: v.label, count: users.filter(v.test).length }))} />

      <div className="my-4 grid grid-cols-2 gap-2.5 md:grid-cols-[minmax(0,1fr)_150px_170px]">
        <SearchBox value={search} onChange={setSearch} placeholder="নাম, ফোন, ইমেইল বা TrxID" className="col-span-2 md:col-span-1" />
        <select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} aria-label="ব্যাচ" className="k-inp">
          <option value="all">সব ব্যাচ</option>
          <option value="men">পুরুষ</option>
          <option value="women">নারী</option>
          <option value="none">ব্যাচ নেই</option>
        </select>
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} aria-label="রোল" className="k-inp">
          <option value="all">সব রোল</option>
          {TOT_ROLE_OPTIONS.map((r) => (
            <option key={r.value} value={r.value}>
              {r.label}
            </option>
          ))}
        </select>
      </div>

      <div className={`panel-split ${selected ? "has-detail" : ""}`}>
        <section className="k-card min-w-0" aria-label="ট্রেইনি তালিকা">
          {filtered.length === 0 ? (
            <Empty
              icon={Users}
              title={users.length === 0 ? "এখনো কোনো ট্রেইনি নেই" : "এই ফিল্টারে কেউ নেই"}
              action={filtering ? <Btn onClick={clearFilters}>ফিল্টার মুছুন</Btn> : null}
            >
              {users.length === 0 ? "কেউ রেজিস্ট্রেশন করলে বা আপনি যোগ করলে এখানে দেখাবে।" : "অন্য শব্দে খুঁজুন অথবা ফিল্টার মুছে দেখুন।"}
            </Empty>
          ) : (
            <>
              <div className={`k-th max-md:hidden ${cols}`}>
                <span>নাম</span>
                <span>ব্যাচ</span>
                <span>পেমেন্ট</span>
                <span>কোর্স</span>
                <span>লগইন</span>
              </div>
              {filtered.map((u) => {
                const [label, tone] = TRAINEE_PAYMENT_CHIP[u.paymentStatus] || TRAINEE_PAYMENT_CHIP.pending;
                const active = u.isActive !== false;
                return (
                  <button
                    key={u._id}
                    type="button"
                    aria-current={selected?._id === u._id || undefined}
                    onClick={() => {
                      setSelectedId(u._id);
                      setPaneOpen(true);
                    }}
                    className={`k-row ${cols}`}
                    data-sel={selected?._id === u._id || undefined}
                  >
                    <Who name={u.fullName} sub={u.phone || u.email} src={u.avatar} />
                    <span className="truncate text-ink-2 max-md:hidden">{batchShort(u.track)}</span>
                    <span>
                      <Chip tone={tone}>{label}</Chip>
                    </span>
                    <span className="text-ink-2 max-md:hidden">{u.enrolmentCount ? `${bn(u.enrolmentCount)}টি` : "নেই"}</span>
                    <span className={`max-md:hidden ${active ? "text-ink-2" : "font-semibold text-bad"}`}>{active ? "চালু" : "বন্ধ"}</span>
                  </button>
                );
              })}
            </>
          )}
        </section>

        {selected && (
          <DetailPane open={paneOpen} onClose={() => setPaneOpen(false)} label={selected.fullName}>
            {renderDetail(selected)}
          </DetailPane>
        )}
      </div>

      {showCreateModal && (
        <Modal
          title={createdInfo ? "ট্রেইনি যোগ হয়েছে" : "নতুন ট্রেইনি"}
          sub={createdInfo ? null : "ইনস্ট্রাক্টর ও অ্যাডমিনের অ্যাকাউন্ট তাঁদের নিজের পেজ থেকে তৈরি হয়।"}
          onClose={closeCreateModal}
          footer={
            createdInfo ? null : (
              <>
                <Btn onClick={closeCreateModal}>বাতিল</Btn>
                <Btn v="p" type="submit" form="new-tot" disabled={creating}>
                  {creating ? "যোগ হচ্ছে…" : "ট্রেইনি যোগ করুন"}
                </Btn>
              </>
            )
          }
        >
          {createdInfo ? (
            <GeneratedPasswordBox password={createdInfo.password} email={createdInfo.email} onDone={closeCreateModal} />
          ) : (
            <form id="new-tot" onSubmit={handleCreateUser} className="space-y-4">
              {createError && (
                <Note tone="r" role="alert">
                  {createError}
                </Note>
              )}
              <Field label="পুরো নাম" required>
                <input type="text" required minLength={2} autoFocus value={createForm.fullName} onChange={set("fullName")} className="k-inp" />
              </Field>
              <Field label="ইমেইল" required hint="এই ইমেইল দিয়ে লগইন করবেন।">
                <input type="email" required value={createForm.email} onChange={set("email")} placeholder="name@example.com" className="k-inp" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="মোবাইল নম্বর">
                  <input type="tel" value={createForm.phone} onChange={set("phone")} placeholder="01XXXXXXXXX" className="k-inp" />
                </Field>
                <Field label="পাসওয়ার্ড" hint="খালি রাখলে নিজে থেকে তৈরি হবে।">
                  <input type="text" autoComplete="new-password" value={createForm.password} onChange={set("password")} className="k-inp" />
                </Field>
                <Field label="ব্যাচ">
                  <select value={createForm.track} onChange={set("track")} className="k-inp">
                    <option value="TOT-MEN">পুরুষ ব্যাচ</option>
                    <option value="TOT-WOMEN-014">নারী ব্যাচ ০১৪</option>
                    <option value="TOT-WOMEN">নারী ব্যাচ</option>
                    <option value="">ব্যাচ ছাড়া</option>
                  </select>
                </Field>
                <Field label="লিঙ্গ">
                  <select value={createForm.gender} onChange={set("gender")} className="k-inp">
                    <option value="male">পুরুষ</option>
                    <option value="female">নারী</option>
                  </select>
                </Field>
                <Field label="রোল">
                  <select value={createForm.role} onChange={set("role")} className="k-inp">
                    {TOT_ROLE_OPTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="পদবী">
                  <input type="text" value={createForm.designation} onChange={set("designation")} placeholder="TOT Trainee Teacher" className="k-inp" />
                </Field>
              </div>
              <Field
                label="পেমেন্ট"
                hint={
                  createForm.paymentStatus === "paid"
                    ? "কোর্স ফি-এর একটি ম্যানুয়াল পেমেন্ট রেকর্ড তৈরি হবে এবং কোর্স চালু হবে।"
                    : createForm.paymentStatus === "free"
                    ? "পেমেন্ট ছাড়াই ব্যাচের কোর্স চালু হবে।"
                    : "পরে এই পেজ বা পেমেন্ট পেজ থেকে যাচাই করা যাবে।"
                }
              >
                <select value={createForm.paymentStatus} onChange={set("paymentStatus")} className="k-inp">
                  <option value="pending">বাকি</option>
                  <option value="paid">পরিশোধিত (ম্যানুয়াল)</option>
                  <option value="free">ফ্রি</option>
                  <option value="failed">ব্যর্থ</option>
                </select>
              </Field>
            </form>
          )}
        </Modal>
      )}

      {/* One-time display of an admin-reset password */}
      {resetInfo && (
        <Modal title="নতুন পাসওয়ার্ড" sub={resetInfo.name} width="max-w-md" onClose={() => setResetInfo(null)}>
          <GeneratedPasswordBox password={resetInfo.password} email={resetInfo.email} onDone={() => setResetInfo(null)} />
        </Modal>
      )}
    </div>
  );
}
