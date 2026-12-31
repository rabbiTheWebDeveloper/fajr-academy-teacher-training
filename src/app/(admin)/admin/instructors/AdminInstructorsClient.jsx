'use client';

import { useState } from "react";
import { Camera, ExternalLink, GraduationCap, KeyRound, Pencil, Phone, Plus, Power, PowerOff, RefreshCw, Star, Trash2, UserPlus } from "lucide-react";
import CloudinaryImageUpload from "@/components/CloudinaryImageUpload";
import PageHeader from "@/components/panel/PageHeader";
import DetailPane from "@/components/panel/DetailPane";
import Modal from "@/components/panel/Modal";
import FormField from "@/components/panel/FormField";
import WhatsAppIcon from "@/components/kit/WhatsAppIcon";
import { Avatar, Btn, Chip, Empty, KV, Note, SearchBox, Who, bn } from "@/components/kit";
import { batchName, batchShort } from "@/lib/batch";
import { clock, relDay } from "@/lib/horizon";
import { useAdminAccess } from "../../AdminAccessContext";
import {
  AdminToast,
  DbErrorBanner,
  GeneratedPasswordBox,
  callApi,
  isWomenTrack,
  useConfirm,
  useToast,
} from "../../_shared/admin-ui";

const EMPTY_FORM = {
  fullName: "",
  email: "",
  phone: "",
  designation: "",
  specialization: "",
  track: "TOT-MEN",
  gender: "male",
  password: "",
  experienceYears: "",
  rating: "",
  bio: "",
  avatar: "",
};

function whatsappHref(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return null;
  return `https://wa.me/${digits.startsWith("880") ? digits : `88${digits}`}`;
}

/** Drop empty optional fields so the server applies its own defaults. */
function createPayload(form) {
  const out = { fullName: form.fullName, email: form.email, track: form.track, gender: form.gender };
  for (const k of ["phone", "designation", "specialization", "bio", "avatar", "password"]) {
    if (String(form[k] || "").trim()) out[k] = form[k];
  }
  if (form.experienceYears !== "") out.experienceYears = Number(form.experienceYears) || 0;
  if (form.rating !== "") out.rating = Number(form.rating) || 0;
  return out;
}

const TRACK_OPTIONS = [["TOT-MEN", "পুরুষ ব্যাচ"], ["TOT-WOMEN-014", "নারী ব্যাচ ০১৪"], ["TOT-WOMEN", "নারী ব্যাচ"], ["", "নির্দিষ্ট ব্যাচ নেই"]];
const GENDER_OPTIONS = [["male", "পুরুষ"], ["female", "নারী"]];
const cols = "grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_64px]";

export default function AdminInstructorsClient({ now, teaching = {}, trainees = {}, initialInstructors, loadError: initialLoadError }) {
  const [instructors, setInstructors] = useState(initialInstructors || []);
  const [loadError, setLoadError] = useState(initialLoadError);
  const [reloading, setReloading] = useState(false);
  const [search, setSearch] = useState("");
  const [trackFilter, setTrackFilter] = useState("all");
  const [selectedId, setSelectedId] = useState(null);
  const [paneOpen, setPaneOpen] = useState(false);
  const [editingInstructor, setEditingInstructor] = useState(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [addError, setAddError] = useState("");
  const [addResult, setAddResult] = useState(null); // { email, password }
  const [resetInfo, setResetInfo] = useState(null); // { name, email, password } shown once
  const { can, isSuper } = useAdminAccess();
  const mayCreate = can("instructors", "create");
  const mayUpdate = can("instructors", "update");
  // Deleting an instructor is super-admin only (isSuper); the API enforces it too.
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  const [formData, setFormData] = useState(EMPTY_FORM);

  const replaceInstructor = (updated) => {
    setInstructors((prev) => prev.map((i) => (i._id === updated._id ? updated : i)));
  };

  const reload = async () => {
    setReloading(true);
    const { ok, data, message } = await callApi("/api/admin/instructors");
    setReloading(false);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setInstructors(data.instructors || []);
    setLoadError(null);
    showToast(`${(data.instructors || []).length} জন ইনস্ট্রাক্টরের সর্বশেষ তথ্য লোড হয়েছে।`);
  };

  const closeAddModal = () => {
    setShowAddModal(false);
    setFormData(EMPTY_FORM);
    setAddError("");
    setAddResult(null);
  };

  // Add Instructor
  const handleAddInstructor = async (e) => {
    e.preventDefault();
    setSaving(true);
    setAddError("");
    const { ok, data, message } = await callApi("/api/admin/instructors", { method: "POST", body: createPayload(formData) });
    setSaving(false);

    if (!ok) {
      setAddError(message);
      showToast(message, "error");
      return;
    }
    if (data.instructor) setInstructors((prev) => [data.instructor, ...prev.filter((i) => i._id !== data.instructor._id)]);
    showToast(message || "নতুন ইনস্ট্রাক্টর যুক্ত হয়েছে!");
    if (data.generatedPassword) {
      setAddResult({ email: data.instructor?.email || formData.email, password: data.generatedPassword });
    } else {
      closeAddModal();
    }
  };

  // Update Instructor
  const handleUpdateInstructor = async (e) => {
    e.preventDefault();
    if (!editingInstructor) return;
    setSaving(true);
    const { ok, data, message } = await callApi("/api/admin/instructors", {
      method: "PATCH",
      body: {
        instructorId: editingInstructor._id,
        fullName: editingInstructor.fullName,
        phone: editingInstructor.phone || "",
        track: editingInstructor.track ?? "TOT-MEN",
        gender: editingInstructor.gender || "male",
        designation: editingInstructor.designation || "",
        specialization: editingInstructor.specialization || "",
        bio: editingInstructor.bio || "",
        experienceYears: Number(editingInstructor.experienceYears) || 0,
        rating: Number(editingInstructor.rating) || 0,
        avatar: editingInstructor.avatar || "",
        isActive: editingInstructor.isActive !== false,
      },
    });
    setSaving(false);

    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.instructor) replaceInstructor(data.instructor);
    showToast(message || "ইনস্ট্রাক্টর প্রোফাইল আপডেট হয়েছে!");
    setEditingInstructor(null);
  };

  const handleToggleActive = async (inst) => {
    const next = inst.isActive === false;
    if (
      !(await confirm(
        next ? `"${inst.fullName}"-এর অ্যাকাউন্ট আবার সক্রিয় করবেন?` : `"${inst.fullName}"-এর অ্যাকাউন্ট নিষ্ক্রিয় করবেন? নিষ্ক্রিয় অবস্থায় লগইন করা যাবে না।`,
        { tone: next ? "primary" : "warning", title: next ? "অ্যাকাউন্ট সক্রিয় করবেন?" : "অ্যাকাউন্ট নিষ্ক্রিয় করবেন?", confirmLabel: next ? "হ্যাঁ, সক্রিয় করুন" : "হ্যাঁ, নিষ্ক্রিয় করুন" }
      ))
    )
      return;
    setBusyId(inst._id);
    const { ok, data, message } = await callApi("/api/admin/instructors", {
      method: "PATCH",
      body: { instructorId: inst._id, isActive: next },
    });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.instructor) replaceInstructor(data.instructor);
    showToast(next ? "ইনস্ট্রাক্টর অ্যাকাউন্ট সক্রিয় করা হয়েছে।" : "ইনস্ট্রাক্টর অ্যাকাউন্ট নিষ্ক্রিয় করা হয়েছে।");
  };

  // New password for an instructor (shown once)
  const handleResetPassword = async (inst) => {
    if (!(await confirm(`"${inst.fullName}"-এর জন্য নতুন পাসওয়ার্ড তৈরি করবেন?\n\nপুরনো পাসওয়ার্ড আর কাজ করবে না।`, { tone: "warning", title: "নতুন পাসওয়ার্ড তৈরি করবেন?", confirmLabel: "হ্যাঁ, তৈরি করুন" }))) return;
    setBusyId(inst._id);
    const { ok, data, message } = await callApi("/api/admin/instructors", {
      method: "PATCH",
      body: { instructorId: inst._id, resetPassword: true },
    });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    if (data.instructor) replaceInstructor(data.instructor);
    if (data.generatedPassword) setResetInfo({ name: inst.fullName, email: inst.email, password: data.generatedPassword });
    showToast("নতুন পাসওয়ার্ড তৈরি হয়েছে।");
  };

  // Delete Instructor
  const handleDeleteInstructor = async (inst) => {
    if (
      !(await confirm(
        `"${inst.fullName}"-এর ইনস্ট্রাক্টর অ্যাকাউন্টটি স্থায়ীভাবে মুছে ফেলবেন?\n\nতাঁর দেওয়া মূল্যায়নগুলো অক্ষত থাকবে। শুধু সাময়িকভাবে বন্ধ করতে চাইলে "নিষ্ক্রিয়" ব্যবহার করুন।`,
        { tone: "danger", title: "ইনস্ট্রাক্টর মুছে ফেলবেন?" }
      ))
    )
      return;

    setBusyId(inst._id);
    const { ok, message } = await callApi(`/api/admin/instructors?id=${encodeURIComponent(inst._id)}`, { method: "DELETE" });
    setBusyId(null);
    if (!ok) {
      showToast(message, "error");
      return;
    }
    setInstructors((prev) => prev.filter((i) => i._id !== inst._id));
    setPaneOpen(false);
    showToast(message || "ইনস্ট্রাক্টর মুছে ফেলা হয়েছে।");
  };

  // Filtered instructors
  const q = search.trim().toLowerCase();
  const filtered = instructors.filter((i) => {
    const matchesSearch =
      !q ||
      [i.fullName, i.email, i.phone, i.designation, i.specialization].some((v) => String(v || "").toLowerCase().includes(q));
    const matchesTrack =
      trackFilter === "all" ? true : trackFilter === "men" ? i.track === "TOT-MEN" : trackFilter === "women" ? isWomenTrack(i.track) : !i.track;
    return matchesSearch && matchesTrack;
  });

  const selected = filtered.find((i) => i._id === selectedId) || filtered[0] || null;

  /** Next class of a trainer, matched by the name written on the class. */
  const nextText = (inst) => {
    const next = teaching[inst.fullName]?.next;
    return next ? `${relDay(next.when.at, now)}${next.when.hasTime ? `, ${clock(next.when.at)}` : ""}` : "";
  };

  const renderDetail = (inst) => {
    const busy = busyId === inst._id;
    const active = inst.isActive !== false;
    const wa = whatsappHref(inst.phone);
    const classCount = teaching[inst.fullName]?.count || 0;
    return (
      <>
        <div className="flex items-center gap-3.5 pr-10 xl:pr-0">
          <Avatar name={inst.fullName} src={inst.avatar} size={60} />
          <div className="min-w-0">
            <h2 className="k-h2 wrap-break-word">{inst.fullName}</h2>
            <p className="k-sub">{inst.designation || "ইনস্ট্রাক্টর"}</p>
            {Number(inst.rating) > 0 && (
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold">
                <Star className="size-4 text-sun-ink" /> {bn(inst.rating)}
              </p>
            )}
          </div>
        </div>
        {!active && (
          <Note tone="a" className="mt-4" title="অ্যাকাউন্ট বন্ধ আছে">
            এখন লগইন করতে পারবেন না।
          </Note>
        )}
        {inst.specialization && <p className="mt-4 font-semibold">{inst.specialization}</p>}
        {inst.bio && <p className="k-sub mt-1 whitespace-pre-line">{inst.bio}</p>}
        <div className="mt-3">
          <KV k="ফোন">{inst.phone}</KV>
          <KV k="ইমেইল">{inst.email}</KV>
          <KV k="দায়িত্বে">{inst.track ? `${batchName(inst.track)}, ${bn(trainees[inst.track] || 0)} জন` : "নির্দিষ্ট ব্যাচ নেই"}</KV>
          <KV k="ক্লাস নিচ্ছেন">{classCount ? `${bn(classCount)}টি` : "এখনো দেওয়া হয়নি"}</KV>
          <KV k="পরের ক্লাস">{nextText(inst) || "ঠিক হয়নি"}</KV>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {mayUpdate && (
            <Btn v="p" size="sm" icon={Pencil} onClick={() => setEditingInstructor({ ...inst })}>
              প্রোফাইল এডিট
            </Btn>
          )}
          {inst.phone && (
            <Btn size="sm" icon={Phone} href={`tel:${inst.phone}`}>
              কল করুন
            </Btn>
          )}
          {wa && (
            <Btn size="sm" icon={WhatsAppIcon} href={wa} external>
              WhatsApp
            </Btn>
          )}
        </div>
        <div className="mt-4 border-t border-line-2 pt-2">
          <a className="k-act" href="/instructor" target="_blank" rel="noopener noreferrer">
            <ExternalLink /> ইনস্ট্রাক্টর পোর্টাল দেখুন
          </a>
          {mayUpdate && (
            <>
              <button type="button" className="k-act" onClick={() => setEditingInstructor({ ...inst })}>
                <Camera /> ছবি বদলান
              </button>
              <button type="button" className="k-act" disabled={busy} onClick={() => handleResetPassword(inst)}>
                <KeyRound /> পাসওয়ার্ড রিসেট করুন
              </button>
              <button type="button" className="k-act" disabled={busy} onClick={() => handleToggleActive(inst)}>
                {active ? <PowerOff /> : <Power />} {active ? "অ্যাকাউন্ট বন্ধ করুন" : "অ্যাকাউন্ট চালু করুন"}
              </button>
            </>
          )}
          {isSuper && (
            <button type="button" className="k-act d" disabled={busy} onClick={() => handleDeleteInstructor(inst)}>
              <Trash2 /> ইনস্ট্রাক্টর মুছে ফেলুন
            </button>
          )}
        </div>
      </>
    );
  };

  /** The fields shared by "new" and "edit". */
  const profileFields = (form, set, { isNew }) => (
    <>
      <div className="sm:col-span-6">
        <CloudinaryImageUpload value={form.avatar || ""} name={form.fullName} onChange={(url) => set("avatar", url)} />
      </div>
      <FormField label="পুরো নাম" required minLength={2} className="sm:col-span-6" value={form.fullName} onChange={(v) => set("fullName", v)} />
      {isNew && <FormField label="ইমেইল" type="email" required className="sm:col-span-3" value={form.email} onChange={(v) => set("email", v)} placeholder="name@example.com" hint="এই ইমেইল দিয়ে লগইন করবেন।" />}
      <FormField label="মোবাইল নম্বর" type="tel" className="sm:col-span-3" value={form.phone} onChange={(v) => set("phone", v)} placeholder="01XXXXXXXXX" />
      <FormField label="পদবি" className="sm:col-span-3" value={form.designation} onChange={(v) => set("designation", v)} placeholder="TOT Master Trainer" />
      <FormField label="যে বিষয়ে দক্ষ" className={isNew ? "sm:col-span-3" : "sm:col-span-6"} value={form.specialization} onChange={(v) => set("specialization", v)} placeholder="তাজবীদ ও মাখরাজ" />
      <FormField label="ব্যাচ" className="sm:col-span-3" value={form.track} onChange={(v) => set("track", v)} options={TRACK_OPTIONS} />
      <FormField label="লিঙ্গ" className="sm:col-span-3" value={form.gender || "male"} onChange={(v) => set("gender", v)} options={GENDER_OPTIONS} />
      <FormField label="অভিজ্ঞতা (বছর)" type="number" min="0" max="60" className="sm:col-span-3" value={form.experienceYears} onChange={(v) => set("experienceYears", v)} />
      <FormField label="রেটিং (৫-এর মধ্যে)" type="number" min="0" max="5" step="0.1" className="sm:col-span-3" value={form.rating} onChange={(v) => set("rating", v)} />
      <FormField label="পরিচিতি" rows={3} className="sm:col-span-6" value={form.bio} onChange={(v) => set("bio", v)} placeholder="শিক্ষাগত যোগ্যতা ও শিক্ষকতার অভিজ্ঞতা" />
    </>
  );

  return (
    <div>
      {confirmDialog}
      <AdminToast toast={toast} onClose={hideToast} />

      <PageHeader
        title="ইনস্ট্রাক্টর"
        sub={`${bn(instructors.filter((i) => i.isActive !== false).length)} জনের লগইন অ্যাকাউন্ট চালু আছে`}
        actions={
          <>
            <Btn icon={RefreshCw} spin={reloading} onClick={reload} disabled={reloading} aria-label="তালিকা আবার লোড করুন" title="তালিকা আবার লোড করুন" className="ic max-sm:!flex-none" />
            {mayCreate && (
              <Btn v="p" icon={Plus} onClick={() => setShowAddModal(true)}>
                নতুন ইনস্ট্রাক্টর
              </Btn>
            )}
          </>
        }
      />
      <DbErrorBanner message={loadError} onRetry={reload} retrying={reloading} />

      <div className="mb-4 grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_180px]">
        <SearchBox value={search} onChange={setSearch} placeholder="নাম, ফোন, পদবি বা বিশেষত্ব" />
        <select value={trackFilter} onChange={(e) => setTrackFilter(e.target.value)} aria-label="ব্যাচ" className="k-inp">
          <option value="all">সব ব্যাচ</option>
          <option value="men">পুরুষ</option>
          <option value="women">নারী</option>
          <option value="none">ব্যাচ নেই</option>
        </select>
      </div>

      <div className={`panel-split ${selected ? "has-detail" : ""}`}>
        <div className="min-w-0 space-y-4">
          <section className="k-card" aria-label="ইনস্ট্রাক্টর তালিকা">
            {filtered.length === 0 ? (
              <Empty
                icon={GraduationCap}
                title={instructors.length === 0 ? "এখনো কোনো ইনস্ট্রাক্টর নেই" : "এই ফিল্টারে কেউ নেই"}
                action={
                  instructors.length > 0 ? (
                    <Btn
                      onClick={() => {
                        setSearch("");
                        setTrackFilter("all");
                      }}
                    >
                      ফিল্টার মুছুন
                    </Btn>
                  ) : null
                }
              />
            ) : (
              <>
                <div className={`k-th max-md:hidden ${cols}`}>
                  <span>নাম</span>
                  <span>ব্যাচ</span>
                  <span>অভিজ্ঞতা</span>
                  <span>পরের ক্লাস</span>
                  <span>লগইন</span>
                </div>
                {filtered.map((inst) => {
                  const active = inst.isActive !== false;
                  const next = nextText(inst);
                  return (
                    <button
                      key={inst._id}
                      type="button"
                      aria-current={selected?._id === inst._id || undefined}
                      data-sel={selected?._id === inst._id || undefined}
                      onClick={() => {
                        setSelectedId(inst._id);
                        setPaneOpen(true);
                      }}
                      className={`k-row ${cols}`}
                    >
                      <Who name={inst.fullName} sub={inst.designation || inst.email} src={inst.avatar} />
                      <span className="truncate text-ink-2 max-md:hidden">{inst.track ? batchShort(inst.track) : "সব"}</span>
                      <span className="text-ink-2 max-md:hidden">{Number(inst.experienceYears) > 0 ? `${bn(inst.experienceYears)} বছর` : "–"}</span>
                      <span className={`truncate max-md:hidden ${next.startsWith("আজ") ? "font-semibold text-brand" : "text-ink-2"}`}>{next || "ঠিক হয়নি"}</span>
                      <span>
                        <Chip tone={active ? "g" : ""}>{active ? "চালু" : "বন্ধ"}</Chip>
                      </span>
                    </button>
                  );
                })}
              </>
            )}
          </section>
          {mayCreate && instructors.length > 0 && instructors.length < 5 && (
            <div className="rounded-[14px] border border-dashed border-line p-6 text-center">
              <p className="font-bold">আরও কাউকে যোগ করবেন?</p>
              <p className="k-sub mb-3">ইনস্ট্রাক্টর নিজের পোর্টাল থেকে ক্লাস নেন, নম্বর দেন ও নোটিশ পাঠান।</p>
              <Btn size="sm" icon={UserPlus} onClick={() => setShowAddModal(true)}>
                ইনস্ট্রাক্টর যোগ করুন
              </Btn>
            </div>
          )}
        </div>

        {selected && (
          <DetailPane open={paneOpen} onClose={() => setPaneOpen(false)} label={selected.fullName}>
            {renderDetail(selected)}
          </DetailPane>
        )}
      </div>

      {editingInstructor && (
        <Modal
          title="প্রোফাইল এডিট করুন"
          sub={editingInstructor.email}
          width="max-w-2xl"
          onClose={() => setEditingInstructor(null)}
          footer={
            <>
              <Btn onClick={() => setEditingInstructor(null)}>বাতিল</Btn>
              <Btn v="p" type="submit" form="edit-instructor" disabled={saving}>
                {saving ? "সংরক্ষণ হচ্ছে…" : "সংরক্ষণ করুন"}
              </Btn>
            </>
          }
        >
          <form id="edit-instructor" onSubmit={handleUpdateInstructor} className="grid gap-4 sm:grid-cols-6">
            {profileFields(editingInstructor, (k, v) => setEditingInstructor((prev) => ({ ...prev, [k]: v })), { isNew: false })}
          </form>
        </Modal>
      )}

      {showAddModal && (
        <Modal
          title={addResult ? "ইনস্ট্রাক্টর যোগ হয়েছে" : "নতুন ইনস্ট্রাক্টর"}
          width={addResult ? "max-w-md" : "max-w-2xl"}
          onClose={closeAddModal}
          footer={
            addResult ? null : (
              <>
                <Btn onClick={closeAddModal}>বাতিল</Btn>
                <Btn v="p" type="submit" form="new-instructor" disabled={saving}>
                  {saving ? "যোগ হচ্ছে…" : "ইনস্ট্রাক্টর যোগ করুন"}
                </Btn>
              </>
            )
          }
        >
          {addResult ? (
            <GeneratedPasswordBox password={addResult.password} email={addResult.email} onDone={closeAddModal} />
          ) : (
            <form id="new-instructor" onSubmit={handleAddInstructor} className="grid gap-4 sm:grid-cols-6">
              {addError && (
                <Note tone="r" role="alert" className="sm:col-span-6">
                  {addError}
                </Note>
              )}
              {profileFields(formData, (k, v) => setFormData((prev) => ({ ...prev, [k]: v })), { isNew: true })}
              <FormField label="পাসওয়ার্ড" autoComplete="new-password" className="sm:col-span-6" value={formData.password} onChange={(v) => setFormData((prev) => ({ ...prev, password: v }))} hint="খালি রাখলে নিজে থেকে তৈরি হবে।" />
            </form>
          )}
        </Modal>
      )}

      {/* One-time display of a reset password */}
      {resetInfo && (
        <Modal title="নতুন পাসওয়ার্ড" sub={resetInfo.name} width="max-w-md" onClose={() => setResetInfo(null)}>
          <GeneratedPasswordBox password={resetInfo.password} email={resetInfo.email} onDone={() => setResetInfo(null)} />
        </Modal>
      )}
    </div>
  );
}
