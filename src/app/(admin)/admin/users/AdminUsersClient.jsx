'use client';

import { useState } from "react";
import { KeyRound, Lock, Pencil, Plus, Power, PowerOff, RefreshCw, Trash2, UserPlus, Users } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import Modal from "@/components/panel/Modal";
import MoreMenu from "@/components/panel/MoreMenu";
import FormField from "@/components/panel/FormField";
import { Btn, Chip, Empty, Note, SearchBox, Who } from "@/components/kit";
import { clock, dateTime, relDay } from "@/lib/horizon";
import {
  AdminToast,
  DbErrorBanner,
  GeneratedPasswordBox,
  callApi,
  useConfirm,
  useToast,
} from "../../_shared/admin-ui";
import AdminRolesPanel from "./AdminRolesPanel";

// A role dropdown value is "super-admin", "admin" (default permissions) or "role:<id>" (custom role).
const EMPTY_FORM = { fullName: "", email: "", phone: "", password: "", roleChoice: "admin", designation: "" };
const BUILTIN_LABEL = { admin: "ডিফল্ট অ্যাডমিন", "super-admin": "সুপার অ্যাডমিন" };
const LEGACY_LABEL = { staff: "স্টাফ (পুরনো)", organizer: "অর্গানাইজার (পুরনো)" };

const choiceOf = (u) => (u.role === "super-admin" ? "super-admin" : u.role === "admin" ? (u.accessRole ? `role:${u.accessRole}` : "admin") : u.role);

/** → the API fields for a dropdown value. */
function parseChoice(choice) {
  if (choice === "super-admin") return { role: "super-admin" };
  if (choice?.startsWith("role:")) return { role: "admin", accessRoleId: choice.slice(5) };
  return { role: "admin", accessRoleId: null };
}

/**
 * Admin → অ্যাডমিন ইউজার ও রোল: admin accounts (UserModel, collection "users") and the
 * permission roles they hold. Super-admin only — the page, the API and the menu all enforce it.
 * TOT trainees and instructors are separate models with their own screens.
 */
export default function AdminUsersClient({ initialUsers, initialRoles, loadError: initialLoadError, currentUserId, now }) {
  const [roleId, setRoleId] = useState(initialRoles?.[0]?._id || "admin"); // role shown in the table below; "new" = a role being made
  const [roleDirty, setRoleDirty] = useState(false);
  const [users, setUsers] = useState(initialUsers || []);
  const [roles, setRoles] = useState(initialRoles || []);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [editingUser, setEditingUser] = useState(null); // { id, fullName, phone, designation, email, roleChoice, isSelf }
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState("");
  const [passwordInfo, setPasswordInfo] = useState(null); // { title, email, password } shown once
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const roleName = (id) => roles.find((r) => r._id === id)?.name;
  const roleOptions = [
    { value: "super-admin", label: BUILTIN_LABEL["super-admin"] },
    { value: "admin", label: BUILTIN_LABEL.admin },
    ...roles.map((r) => ({ value: `role:${r._id}`, label: r.name })),
  ];
  const choiceLabel = (choice) => roleOptions.find((o) => o.value === choice)?.label || LEGACY_LABEL[choice] || choice;

  const replaceUser = (updated) => setUsers((prev) => prev.map((u) => (u._id === updated._id ? updated : u)));

  const reload = async () => {
    setReloading(true);
    const [usersRes, rolesRes] = await Promise.all([callApi("/api/admin/users"), callApi("/api/admin/roles")]);
    setReloading(false);
    if (!usersRes.ok) return showToast(usersRes.message, "error");
    setUsers(usersRes.data.users || []);
    if (rolesRes.ok) setRoles(rolesRes.data.roles || []);
    setLoadError(null);
    showToast(`${(usersRes.data.users || []).length} জন অ্যাডমিনের তথ্য লোড হয়েছে।`);
  };

  // Role holder counts change when roles are added / removed — refresh them quietly.
  const refreshRoles = async () => {
    const { ok, data } = await callApi("/api/admin/roles");
    if (ok) setRoles(data.roles || []);
  };

  const closeCreate = () => {
    setShowCreate(false);
    setForm(EMPTY_FORM);
    setCreateError("");
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setCreating(true);
    setCreateError("");
    const { roleChoice, ...rest } = form;
    const { ok, data, message } = await callApi("/api/admin/users", { method: "POST", body: { ...rest, ...parseChoice(roleChoice) } });
    setCreating(false);
    if (!ok) {
      setCreateError(message);
      return;
    }
    if (data.user) setUsers((prev) => [data.user, ...prev.filter((u) => u._id !== data.user._id)]);
    showToast(message || "অ্যাডমিন অ্যাকাউন্ট তৈরি হয়েছে!");
    if (data.generatedPassword) {
      setPasswordInfo({ title: "নতুন অ্যাডমিনের পাসওয়ার্ড", email: data.user?.email || form.email, password: data.generatedPassword });
    }
    closeCreate();
    refreshRoles();
  };

  const patchUser = async (user, body, successText) => {
    setBusyId(user._id);
    const { ok, data, message } = await callApi("/api/admin/users", { method: "PATCH", body: { id: user._id, ...body } });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return null;
    }
    if (data.user) replaceUser(data.user);
    showToast(successText || message || "আপডেট হয়েছে।");
    return data;
  };

  const handleRole = async (user, choice) => {
    if (choice === choiceOf(user)) return;
    if (!(await confirm(`"${user.fullName}"-এর রোল ${choiceLabel(choiceOf(user))} থেকে ${choiceLabel(choice)} করবেন?`, { title: "রোল পরিবর্তন করবেন?", confirmLabel: "হ্যাঁ, পরিবর্তন করুন" }))) return;
    const data = await patchUser(user, parseChoice(choice), `রোল পরিবর্তন হয়েছে: ${choiceLabel(choice)}`);
    if (data) refreshRoles();
  };

  const handleToggleActive = async (user) => {
    const next = user.isActive === false;
    const text = next
      ? `"${user.fullName}"-এর অ্যাকাউন্ট আবার সক্রিয় করবেন?`
      : `"${user.fullName}"-এর অ্যাকাউন্ট নিষ্ক্রিয় করবেন? নিষ্ক্রিয় অ্যাকাউন্ট দিয়ে লগইন করা যাবে না।`;
    if (!(await confirm(text, { tone: next ? "primary" : "warning", title: next ? "অ্যাকাউন্ট সক্রিয় করবেন?" : "অ্যাকাউন্ট নিষ্ক্রিয় করবেন?", confirmLabel: next ? "হ্যাঁ, সক্রিয় করুন" : "হ্যাঁ, নিষ্ক্রিয় করুন" }))) return;
    patchUser(user, { isActive: next }, next ? "অ্যাকাউন্ট সক্রিয় করা হয়েছে।" : "অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।");
  };

  const handleReset = async (user) => {
    if (!(await confirm(`"${user.fullName}"-এর জন্য নতুন পাসওয়ার্ড তৈরি করবেন?\n\nপুরনো পাসওয়ার্ড আর কাজ করবে না।`, { tone: "warning", title: "নতুন পাসওয়ার্ড তৈরি করবেন?", confirmLabel: "হ্যাঁ, তৈরি করুন" }))) return;
    const data = await patchUser(user, { resetPassword: true }, "নতুন পাসওয়ার্ড তৈরি হয়েছে।");
    if (data?.generatedPassword) setPasswordInfo({ title: `${user.fullName}: নতুন পাসওয়ার্ড`, email: user.email, password: data.generatedPassword });
  };

  const handleDelete = async (user) => {
    if (!(await confirm(`"${user.fullName}" (${user.email}) অ্যাডমিন অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলবেন?`, { tone: "danger", title: "অ্যাডমিন অ্যাকাউন্ট মুছে ফেলবেন?" }))) return;
    setBusyId(user._id);
    const { ok, message } = await callApi(`/api/admin/users?id=${encodeURIComponent(user._id)}`, { method: "DELETE" });
    setBusyId(null);
    if (!ok) return showToast(message, "error");
    setUsers((prev) => prev.filter((u) => u._id !== user._id));
    showToast(message || "অ্যাডমিন মুছে ফেলা হয়েছে।");
    refreshRoles();
  };

  const openEditUser = (u) => {
    setEditError("");
    setEditingUser({
      id: u._id,
      email: u.email,
      fullName: u.fullName || "",
      phone: u.phone || "",
      designation: u.designation || "",
      roleChoice: choiceOf(u),
      isSelf: u._id === currentUserId,
    });
  };

  const handleSaveUserEdit = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditSaving(true);
    setEditError("");
    const payload = {
      id: editingUser.id,
      fullName: editingUser.fullName,
      phone: editingUser.phone,
      designation: editingUser.designation,
      ...(editingUser.isSelf ? {} : parseChoice(editingUser.roleChoice)),
    };
    const { ok, data, message } = await callApi("/api/admin/users", { method: "PATCH", body: payload });
    setEditSaving(false);
    if (!ok) {
      setEditError(message);
      return;
    }
    if (data.user) replaceUser(data.user);
    setEditingUser(null);
    showToast(message || "অ্যাডমিন তথ্য আপডেট হয়েছে।");
    refreshRoles();
  };

  const q = search.trim().toLowerCase();
  const filtered = users.filter(
    (u) =>
      !q ||
      [u.fullName, u.email, u.phone, u.designation, roleName(u.accessRole)].some((v) => String(v || "").toLowerCase().includes(q))
  );

  const pickRole = async (id) => {
    if (id === roleId) return;
    if (roleDirty && !(await confirm("রোলের যে বদলগুলো করেছেন তা সংরক্ষণ করা হয়নি।", { tone: "warning", title: "সংরক্ষণ না করেই যাবেন?" }))) return;
    setRoleDirty(false);
    setRoleId(id);
  };
  const lastSeen = (value) => {
    const ms = value ? new Date(value).getTime() : NaN;
    if (!Number.isFinite(ms)) return "এখনো করেননি";
    const day = relDay(ms, now);
    return day === "আজ" || day === "গতকাল" ? `${day}, ${clock(ms)}` : dateTime(ms, { time: false });
  };

  const roleSelect = (u, busy) => {
    const value = choiceOf(u);
    return (
      <select value={value} disabled={busy} aria-label={`${u.fullName}: রোল`} onChange={(e) => handleRole(u, e.target.value)} className="k-inp">
        {!roleOptions.some((o) => o.value === value) && <option value={value}>{LEGACY_LABEL[value] || BUILTIN_LABEL[value] || "(মুছে ফেলা রোল)"}</option>}
        {roleOptions.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    );
  };
  const cols = "grid-cols-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1.6fr)_minmax(0,1.3fr)_minmax(0,1.1fr)_64px_36px]";

  return (
    <div>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="অ্যাডমিন ও রোল"
        sub="কে কী দেখতে ও বদলাতে পারবেন"
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="তালিকা আবার লোড করুন" title="তালিকা আবার লোড করুন" className="ic max-sm:!flex-none" />
            <Btn
              icon={Plus}
              onClick={async () => {
                await pickRole("new");
                document.getElementById("roles")?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
            >
              নতুন রোল
            </Btn>
            <Btn v="p" icon={UserPlus} onClick={() => setShowCreate(true)}>
              নতুন অ্যাডমিন
            </Btn>
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-3">
        <h2 className="k-h2">অ্যাডমিন</h2>
        {(users.length > 6 || search) && <SearchBox value={search} onChange={setSearch} placeholder="নাম, ইমেইল বা রোল" className="w-full sm:w-72" />}
      </div>
      <section className="k-card" aria-label="অ্যাডমিন তালিকা">
        {filtered.length === 0 ? (
          <Empty icon={Users} title={users.length === 0 ? "কোনো অ্যাডমিন অ্যাকাউন্ট নেই" : "এই নামে কেউ নেই"} action={search ? <Btn onClick={() => setSearch("")}>খোঁজা মুছুন</Btn> : null} />
        ) : (
          <>
            <div className={`k-th max-lg:hidden ${cols}`}>
              <span>নাম</span>
              <span>যোগাযোগ</span>
              <span>রোল</span>
              <span>শেষ লগইন</span>
              <span>লগইন</span>
              <span />
            </div>
            {filtered.map((u) => {
              const isSelf = u._id === currentUserId;
              const active = u.isActive !== false;
              const busy = busyId === u._id;
              return (
                <div key={u._id} className={`k-row ${cols}`} aria-busy={busy}>
                  <Who name={u.fullName} sub={[isSelf && "আপনি", u.designation].filter(Boolean).join(", ") || "অ্যাডমিন"} />
                  <div className="min-w-0 text-sm max-lg:order-1 max-lg:col-span-2">
                    <div className="truncate">{u.email}</div>
                    {u.phone && <div className="k-meta">{u.phone}</div>}
                  </div>
                  <div className="min-w-0 max-lg:order-2 max-lg:col-span-2">{isSelf ? <b className="font-semibold">{choiceLabel(choiceOf(u))}</b> : roleSelect(u, busy)}</div>
                  <div className="text-sm text-ink-2 max-lg:order-3 max-lg:col-span-2">
                    <span className="lg:hidden">শেষ লগইন: </span>
                    {lastSeen(u.lastLogin)}
                  </div>
                  <span className="max-lg:hidden">
                    <Chip tone={active ? "g" : ""}>{active ? "চালু" : "বন্ধ"}</Chip>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="lg:hidden">
                      <Chip tone={active ? "g" : ""}>{active ? "চালু" : "বন্ধ"}</Chip>
                    </span>
                    <MoreMenu
                      label={`${u.fullName}: আরও কাজ`}
                      items={[
                        { icon: Pencil, label: "তথ্য এডিট করুন", disabled: busy, onSelect: () => openEditUser(u) },
                        { icon: KeyRound, label: "পাসওয়ার্ড রিসেট করুন", disabled: busy, onSelect: () => handleReset(u) },
                        !(isSelf && active) && { icon: active ? PowerOff : Power, label: active ? "অ্যাকাউন্ট বন্ধ করুন" : "অ্যাকাউন্ট চালু করুন", disabled: busy, onSelect: () => handleToggleActive(u) },
                        !isSelf && { icon: Trash2, label: "অ্যাডমিন মুছে ফেলুন", danger: true, disabled: busy, onSelect: () => handleDelete(u) },
                      ]}
                    />
                  </span>
                </div>
              );
            })}
          </>
        )}
      </section>

      <h2 id="roles" className="k-h2 mb-2.5 mt-8 scroll-mt-6">
        রোল ও অনুমতি
      </h2>
      <AdminRolesPanel roles={roles} setRoles={setRoles} roleId={roleId} onPick={pickRole} setRoleId={setRoleId} onDirty={setRoleDirty} showToast={showToast} confirm={confirm} onChanged={refreshRoles} />
      <p className="k-meta mt-3 flex items-center gap-2">
        <Lock className="size-4 shrink-0" /> কিছু মুছে ফেলা এবং অ্যাডমিন ও রোল বদলানো শুধু সুপার অ্যাডমিন পারেন।
      </p>

      {showCreate && (
        <Modal
          title="নতুন অ্যাডমিন"
          sub="ট্রেইনি ও ইনস্ট্রাক্টরের অ্যাকাউন্ট তাঁদের নিজের পেজ থেকে তৈরি হয়।"
          width="max-w-xl"
          onClose={closeCreate}
          footer={
            <>
              <Btn onClick={closeCreate}>বাতিল</Btn>
              <Btn v="p" type="submit" form="new-admin" disabled={creating}>
                {creating ? "তৈরি হচ্ছে…" : "অ্যাডমিন যোগ করুন"}
              </Btn>
            </>
          }
        >
          <form id="new-admin" onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2">
            {createError && (
              <Note tone="r" role="alert" className="sm:col-span-2">
                {createError}
              </Note>
            )}
            <FormField label="পুরো নাম" required minLength={2} className="sm:col-span-2" value={form.fullName} onChange={(v) => setForm({ ...form, fullName: v })} />
            <FormField label="ইমেইল" type="email" required value={form.email} onChange={(v) => setForm({ ...form, email: v })} placeholder="name@example.com" hint="এই ইমেইল দিয়ে লগইন করবেন।" />
            <FormField label="মোবাইল নম্বর" type="tel" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} placeholder="01XXXXXXXXX" />
            <FormField label="রোল" value={form.roleChoice} onChange={(v) => setForm({ ...form, roleChoice: v })} options={roleOptions.map((o) => [o.value, o.label])} />
            <FormField label="পদবি" value={form.designation} onChange={(v) => setForm({ ...form, designation: v })} />
            <FormField label="পাসওয়ার্ড" autoComplete="new-password" className="sm:col-span-2" value={form.password} onChange={(v) => setForm({ ...form, password: v })} hint="খালি রাখলে নিজে থেকে তৈরি হবে।" />
          </form>
        </Modal>
      )}

      {editingUser && (
        <Modal
          title="অ্যাডমিনের তথ্য"
          sub={editingUser.email}
          width="max-w-xl"
          onClose={() => setEditingUser(null)}
          footer={
            <>
              <Btn onClick={() => setEditingUser(null)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="edit-admin" disabled={editSaving}>
                {editSaving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
              </Btn>
            </>
          }
        >
          <form id="edit-admin" onSubmit={handleSaveUserEdit} className="grid gap-4 sm:grid-cols-2">
            {editError && (
              <Note tone="r" role="alert" className="sm:col-span-2">
                {editError}
              </Note>
            )}
            <FormField label="পুরো নাম" required minLength={2} className="sm:col-span-2" value={editingUser.fullName} onChange={(v) => setEditingUser({ ...editingUser, fullName: v })} />
            <FormField label="মোবাইল নম্বর" type="tel" value={editingUser.phone} onChange={(v) => setEditingUser({ ...editingUser, phone: v })} />
            <FormField label="পদবি" value={editingUser.designation} onChange={(v) => setEditingUser({ ...editingUser, designation: v })} />
            <FormField
              label="রোল"
              className="sm:col-span-2"
              disabled={editingUser.isSelf}
              hint={editingUser.isSelf ? "নিজের রোল নিজে বদলানো যায় না।" : null}
              value={editingUser.roleChoice}
              onChange={(v) => setEditingUser({ ...editingUser, roleChoice: v })}
              options={[
                ...(roleOptions.some((o) => o.value === editingUser.roleChoice) ? [] : [[editingUser.roleChoice, LEGACY_LABEL[editingUser.roleChoice] || "(মুছে ফেলা রোল)"]]),
                ...roleOptions.map((o) => [o.value, o.label]),
              ]}
            />
          </form>
        </Modal>
      )}

      {/* One-time display of a generated password */}
      {passwordInfo && (
        <Modal title={passwordInfo.title} width="max-w-md" onClose={() => setPasswordInfo(null)}>
          <GeneratedPasswordBox password={passwordInfo.password} email={passwordInfo.email} onDone={() => setPasswordInfo(null)} />
        </Modal>
      )}
    </div>
  );
}
