"use client";

import { useState } from "react";
import { Lock, Trash2 } from "lucide-react";
import FormField from "@/components/panel/FormField";
import { Btn, Note, bn } from "@/components/kit";
import { callApi } from "../../_shared/admin-ui";
import { ASSIGNABLE_ACTIONS, DEFAULT_ADMIN_PERMISSIONS, PERMISSION_MODULES, normalizePermissions, permissionKey } from "@/lib/rbac";

const ACTION_TEXT = { read: "দেখা", create: "যোগ করা", update: "বদলানো" };
const ROW = "grid grid-cols-[minmax(0,1fr)_52px_64px_64px] items-center gap-2 px-4 sm:grid-cols-[minmax(0,1fr)_84px_84px_84px_130px] sm:px-5";

/**
 * Roles on the left, what the chosen role may do on the right (super-admin only; the page and the
 * API both enforce it). Deleting is locked on every row: it always stays with the super-admin.
 */
export default function AdminRolesPanel({ roles, setRoles, roleId, onPick, setRoleId, onDirty, showToast, confirm, onChanged }) {
  const current = roles.find((r) => r._id === roleId) || null;
  const isNew = roleId === "new";
  const items = [
    ...(isNew ? [{ id: "new", name: "নতুন রোল", sub: "এখনো সংরক্ষণ হয়নি" }] : []),
    ...roles.map((r) => ({ id: r._id, name: r.name, sub: r.userCount ? `${bn(r.userCount)} জন ব্যবহার করছেন` : "কেউ নেই" })),
    { id: "admin", name: "ডিফল্ট অ্যাডমিন", sub: "সব দেখা ও বদলানো" },
  ];
  const shown = isNew ? "new" : current ? current._id : "admin";

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
      <div className="k-card grid gap-1 p-2 max-lg:flex max-lg:overflow-x-auto" role="group" aria-label="রোল">
        {items.map((r) => (
          <button
            key={r.id}
            type="button"
            aria-pressed={shown === r.id}
            onClick={() => onPick(r.id)}
            className={`cursor-pointer rounded-lg px-3.5 py-2.5 text-left max-lg:shrink-0 ${shown === r.id ? "bg-brand-soft" : "hover:bg-sunk"}`}
          >
            <span className="block font-semibold leading-snug">{r.name}</span>
            <span className="k-meta block">{r.sub}</span>
          </button>
        ))}
      </div>
      <RoleEditor
        key={shown}
        role={current}
        isNew={isNew}
        onDirty={onDirty}
        showToast={showToast}
        confirm={confirm}
        onSaved={(role) => {
          setRoles((prev) => (isNew ? [...prev, role] : prev.map((r) => (r._id === role._id ? role : r))));
          setRoleId(role._id);
          onChanged?.();
        }}
        onDeleted={(role) => {
          setRoles((prev) => prev.filter((r) => r._id !== role._id));
          setRoleId("admin");
          onChanged?.();
        }}
        onCancel={() => setRoleId(roles[0]?._id || "admin")}
      />
    </div>
  );
}

function RoleEditor({ role, isNew, onDirty, showToast, confirm, onSaved, onDeleted, onCancel }) {
  const fixed = !role && !isNew; // the built-in admin role can't be changed
  const [form, setForm] = useState({
    name: role?.name || "",
    description: role?.description || "",
    permissions: role ? [...role.permissions] : fixed ? DEFAULT_ADMIN_PERMISSIONS : [],
  });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const change = (patch) => {
    setForm((prev) => ({ ...prev, ...(typeof patch === "function" ? patch(prev) : patch) }));
    setDirty(true);
    onDirty(true);
  };

  // Ticking create/update ticks "দেখা" too; unticking "দেখা" clears the rest of that row.
  const toggle = (moduleId, action) =>
    change((prev) => {
      const key = permissionKey(moduleId, action);
      const has = new Set(prev.permissions);
      if (has.has(key)) {
        has.delete(key);
        if (action === "read") for (const a of ASSIGNABLE_ACTIONS) has.delete(permissionKey(moduleId, a));
      } else {
        has.add(key);
      }
      return { permissions: normalizePermissions([...has]) };
    });

  const setAll = (mode) =>
    change({
      permissions: normalizePermissions(PERMISSION_MODULES.flatMap((m) => m.actions.filter((a) => mode === "all" || (mode === "read" && a === "read")).map((a) => permissionKey(m.id, a)))),
    });

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    const { ok, data, message } = await callApi("/api/admin/roles", { method: role ? "PATCH" : "POST", body: role ? { id: role._id, ...form } : form });
    setSaving(false);
    if (!ok) return setError(message);
    setDirty(false);
    onDirty(false);
    showToast(message || "রোল সংরক্ষণ হয়েছে।");
    onSaved(data.role);
  };

  const remove = async () => {
    if (!(await confirm(`“${role.name}” রোলটি স্থায়ীভাবে মুছে ফেলবেন?`, { tone: "danger", title: "রোল মুছে ফেলবেন?" }))) return;
    setSaving(true);
    const { ok, message } = await callApi(`/api/admin/roles?id=${encodeURIComponent(role._id)}`, { method: "DELETE" });
    setSaving(false);
    if (!ok) return showToast(message, "error");
    onDirty(false);
    showToast(message || "রোল মুছে ফেলা হয়েছে।");
    onDeleted(role);
  };

  return (
    <form onSubmit={save} className="k-card min-w-0">
      {!fixed && (
        <div className="grid gap-4 border-b border-line-2 p-4 sm:grid-cols-2 sm:p-5">
          {error && (
            <Note tone="r" role="alert" className="sm:col-span-2">
              {error}
            </Note>
          )}
          <FormField label="রোলের নাম" required minLength={2} maxLength={40} autoFocus={isNew} value={form.name} onChange={(v) => change({ name: v })} placeholder="ভর্তি বিভাগ" />
          <FormField label="কী কাজ করেন" maxLength={200} value={form.description} onChange={(v) => change({ description: v })} placeholder="পেমেন্ট যাচাই ও ভর্তি" />
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Btn size="sm" onClick={() => setAll("read")}>সব দেখা</Btn>
            <Btn size="sm" onClick={() => setAll("all")}>সব অনুমতি</Btn>
            <Btn size="sm" onClick={() => setAll("none")}>সব তুলে নিন</Btn>
          </div>
        </div>
      )}
      <div role="table" aria-label="অনুমতি">
        <div role="row" className={`${ROW} h-11 bg-sunk text-sm font-semibold text-ink-2 ${fixed ? "rounded-t-[13px]" : ""}`}>
          <span role="columnheader">বিভাগ</span>
          {ASSIGNABLE_ACTIONS.map((a) => (
            <span role="columnheader" key={a} className="text-center leading-tight max-sm:text-xs">
              {ACTION_TEXT[a]}
            </span>
          ))}
          <span role="columnheader" className="max-sm:hidden">মুছে ফেলা</span>
        </div>
        {PERMISSION_MODULES.map((m) => (
          <div role="row" key={m.id} className={`${ROW} min-h-[50px] border-t border-line-2 py-2`}>
            <span role="cell" className="min-w-0" title={m.hint}>
              <span className="block font-medium leading-snug">{m.label}</span>
              <span className="k-meta block max-sm:hidden">{m.hint}</span>
            </span>
            {ASSIGNABLE_ACTIONS.map((a) => (
              <span role="cell" key={a} className="flex justify-center">
                {m.actions.includes(a) ? (
                  <input
                    type="checkbox"
                    checked={form.permissions.includes(permissionKey(m.id, a))}
                    disabled={fixed}
                    onChange={() => toggle(m.id, a)}
                    aria-label={`${m.label}: ${ACTION_TEXT[a]}`}
                    className="size-5 cursor-pointer accent-brand disabled:cursor-default"
                  />
                ) : (
                  <span className="text-ink-3">–</span>
                )}
              </span>
            ))}
            <span role="cell" className="k-meta flex items-center gap-1.5 max-sm:hidden">
              <Lock className="size-3.5" /> সুপার অ্যাডমিন
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2.5 border-t border-line px-4 py-3.5 sm:px-5">
        {fixed ? (
          <span className="k-meta">এই রোলটি বদলানো যায় না। আলাদা অনুমতি দিতে নতুন রোল তৈরি করুন।</span>
        ) : (
          <>
            {role && (
              <Btn size="sm" icon={Trash2} v="d" onClick={remove} disabled={saving || role.userCount > 0} title={role.userCount > 0 ? "আগে এই রোলের অ্যাডমিনদের রোল বদলান" : undefined}>
                রোল মুছুন
              </Btn>
            )}
            <span className="k-meta min-w-0 flex-1 max-sm:hidden">{dirty ? "বদল এখনো সংরক্ষণ হয়নি।" : isNew ? "" : "সংরক্ষণ করলেই কার্যকর হবে।"}</span>
            {isNew && <Btn className="ml-auto" onClick={() => { onDirty(false); onCancel(); }}>বাতিল</Btn>}
            <Btn v="p" type="submit" disabled={saving || (!dirty && !isNew)} className={isNew ? "" : "max-sm:ml-auto"}>
              {saving ? "সংরক্ষণ হচ্ছে…" : isNew ? "রোল তৈরি করুন" : "রোল সংরক্ষণ করুন"}
            </Btn>
          </>
        )}
      </div>
    </form>
  );
}
