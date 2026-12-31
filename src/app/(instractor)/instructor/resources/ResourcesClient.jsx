'use client';

import { useState } from "react";
import { FolderOpen, Lock, Plus, Trash2 } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import DetailPane from "@/components/panel/DetailPane";
import FormField from "@/components/panel/FormField";
import MoreMenu from "@/components/panel/MoreMenu";
import FileIcon from "@/components/kit/FileIcon";
import { Btn, Empty, SearchBox, Tabs, bn } from "@/components/kit";
import { courseShort } from "@/lib/batch";
import { COURSE_STATE_LABEL, courseState } from "@/lib/course-state";
import ErrorBanner from "../../_shared/ErrorBanner";
import { FlashMessage, useFlash } from "../../_shared/Flash";
import { Toast, useConfirm, useToast } from "../../_shared/feedback";
import { apiFetch } from "../../_shared/api";
import { isHttpsUrl } from "../../_shared/utils";

const CATEGORIES = [
  "কুরআন শিক্ষা ও তাজবীদ",
  "টিচিং পেডাগজি",
  "লেসন প্ল্যান",
  "ডিজিটাল স্কিলস",
  "লার্নার সাইকোলজি",
  "সার্টিফিকেশন ও পরীক্ষা",
];

const CATEGORY_SHORT = { "কুরআন শিক্ষা ও তাজবীদ": "তাজবীদ", "সার্টিফিকেশন ও পরীক্ষা": "পরীক্ষা" };
const FORMATS = [
  ["PDF", "PDF"],
  ["DOCX", "Word ফাইল"],
  ["SLIDES", "স্লাইড"],
  ["VIDEO", "ভিডিও"],
  ["DRIVE", "Google Drive ফোল্ডার"],
  ["ZIP", "ZIP ফাইল"],
  ["LINK", "ওয়েব লিংক"],
];

const EMPTY_FORM = {
  courseId: "",
  title: "",
  category: CATEGORIES[0],
  format: "PDF",
  size: "",
  fileUrl: "",
  desc: "",
  isDownloadable: true,
};

export default function ResourcesClient({ initialCourses = [], loadError = null }) {
  const [courses, setCourses] = useState(initialCourses);
  const [pageError, setPageError] = useState(loadError);
  const [courseId, setCourseId] = useState(initialCourses[0]?.courseId || "");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false); // phones only; beside the list on wide screens
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingKey, setDeletingKey] = useState(null);
  const [form, setForm] = useState({ ...EMPTY_FORM, courseId: initialCourses[0]?.courseId || "" });
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();
  const formFlash = useFlash();

  const categories = [
    ...new Set([...CATEGORIES, ...courses.flatMap((c) => (c.resources || []).map((r) => r.category).filter(Boolean))]),
  ];

  const q = search.trim().toLowerCase();
  const matches = (r) =>
    (!q || (r.title || "").toLowerCase().includes(q) || (r.desc || "").toLowerCase().includes(q)) &&
    (categoryFilter === "all" || r.category === categoryFilter);

  const course = courses.find((c) => c.courseId === courseId) || courses[0] || null;
  const all = course?.resources || [];
  const list = all.filter(matches);
  const usedCategories = categories.filter((c) => c === categoryFilter || all.some((r) => r.category === c));

  const reload = async () => {
    try {
      const data = await apiFetch("/api/instructor/resources");
      setCourses(data.courses || []);
      setPageError(null);
    } catch (err) {
      showToast(err.message || "তালিকা আবার আনা যায়নি।", "error");
    }
  };

  const switchCourse = (id) => {
    setCourseId(id);
    setCategoryFilter("all");
    setForm((f) => (f.courseId === "all" ? f : { ...f, courseId: id }));
  };

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));

  const handleAddResource = async (e) => {
    e.preventDefault();
    formFlash.clear();
    if (!form.courseId) {
      formFlash.show("error", "কোন ব্যাচের জন্য রিসোর্স, তা নির্বাচন করুন।");
      return;
    }
    if (!form.title.trim()) {
      formFlash.show("error", "রিসোর্সের শিরোনাম লিখুন।");
      return;
    }
    if (!isHttpsUrl(form.fileUrl)) {
      formFlash.show("error", "ফাইল লিঙ্কটি অবশ্যই https:// দিয়ে শুরু হতে হবে।");
      return;
    }

    setIsSubmitting(true);
    try {
      const data = await apiFetch("/api/instructor/resources", {
        method: "POST",
        body: {
          courseId: form.courseId,
          title: form.title.trim(),
          category: form.category,
          format: form.format,
          size: form.size.trim(),
          fileUrl: form.fileUrl.trim(),
          desc: form.desc.trim(),
          isDownloadable: form.isDownloadable,
        },
      });
      if (data.resource) {
        setCourses((list) =>
          list.map((c) =>
            form.courseId === "all" || c.courseId === form.courseId
              ? { ...c, resources: [...(c.resources || []), data.resource] }
              : c
          )
        );
      }
      showToast(data.message || "রিসোর্স যোগ হয়েছে।");
      setFormOpen(false);
      setForm((f) => ({ ...EMPTY_FORM, courseId: f.courseId, category: f.category, format: f.format }));
    } catch (err) {
      formFlash.show("error", err.message || "রিসোর্স যোগ করতে ব্যর্থ হয়েছে");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteResource = async (item) => {
    if (!(await confirm(`"${item.title}" ${courseShort(course)} থেকে মুছে ফেলবেন? ট্রেইনিরা আর এটি দেখতে পাবেন না।`, { tone: "danger", title: "রিসোর্স মুছে ফেলবেন?" }))) return;
    const key = `${course.courseId}:${item.resourceId}`;
    setDeletingKey(key);
    try {
      const qs = new URLSearchParams({ resourceId: item.resourceId, courseId: course.courseId });
      const data = await apiFetch(`/api/instructor/resources?${qs.toString()}`, { method: "DELETE" });
      setCourses((list) =>
        list.map((c) =>
          c.courseId === course.courseId
            ? { ...c, resources: (c.resources || []).filter((r) => r.resourceId !== item.resourceId) }
            : c
        )
      );
      showToast(data.message || "রিসোর্স মুছে ফেলা হয়েছে।");
    } catch (err) {
      showToast(err.message || "রিসোর্স মুছে ফেলা যায়নি।", "error");
      // 404 = the list on screen is stale; resync with the database.
      if (err.status === 404) reload();
    } finally {
      setDeletingKey(null);
    }
  };

  return (
    <div>
      {confirmDialog}
      <PageHeader
        title="রিসোর্স"
        sub="ট্রেইনিরা স্টাডি বুকস পেজে এই ফাইলগুলো পাবেন"
        actions={
          <Btn v="p" icon={Plus} className="xl:!hidden" onClick={() => setFormOpen(true)} disabled={courses.length === 0}>
            রিসোর্স যোগ করুন
          </Btn>
        }
      />
      <ErrorBanner message={pageError} />

      {!course ? (
        !pageError && (
          <div className="k-card">
            <Empty icon={FolderOpen} title="এখনো কোনো কোর্স নেই">
              অ্যাডমিন কোর্স তৈরি করলে এখানে ফাইল যোগ করা যাবে।
            </Empty>
          </div>
        )
      ) : (
        <>
          <Tabs label="ব্যাচ" value={course.courseId} onChange={switchCourse} items={courses.map((c) => ({ id: c.courseId, label: courseShort(c), count: (c.resources || []).length }))} />
          {courseState(course) !== "published" && <p className="k-sub mt-3">এই কোর্সটি এখন {COURSE_STATE_LABEL[courseState(course)]}।</p>}

          <div className="my-4 flex flex-wrap items-center gap-2.5">
            <SearchBox value={search} onChange={setSearch} placeholder="ফাইলের নাম" className="w-full sm:w-[280px]" />
            {usedCategories.length > 1 && (
              <div className="flex max-w-full gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label="বিভাগ">
                {["all", ...usedCategories].map((c) => (
                  <button key={c} type="button" aria-pressed={categoryFilter === c} onClick={() => setCategoryFilter(c)} className={`k-btn sm ${categoryFilter === c ? "!border-ink !bg-ink !text-surface" : ""}`}>
                    {c === "all" ? "সব" : CATEGORY_SHORT[c] || c}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="panel-split has-detail">
            <div className="k-card px-4 py-1 sm:px-[1.375rem]">
              {list.length === 0 ? (
                <Empty
                  icon={FolderOpen}
                  title={all.length === 0 ? "এই ব্যাচে এখনো কোনো ফাইল নেই" : "এই নামে বা বিভাগে কিছু নেই"}
                  action={
                    all.length === 0 && (
                      <Btn icon={Plus} className="xl:!hidden" onClick={() => setFormOpen(true)}>
                        প্রথম ফাইল যোগ করুন
                      </Btn>
                    )
                  }
                >
                  {all.length === 0 ? "শিট, স্লাইড বা ভিডিওর লিংক যোগ করলে ট্রেইনিরা সাথে সাথে পাবেন।" : null}
                </Empty>
              ) : (
                <ul>
                  {list.map((item, idx) => {
                    const key = `${course.courseId}:${item.resourceId || item._id || idx}`;
                    return (
                      <li key={key} className="flex items-center gap-3.5 border-b border-line-2 py-3.5 last:border-0">
                        <FileIcon format={item.format} />
                        <div className="min-w-0 flex-1">
                          <div className="font-semibold leading-snug">{item.title}</div>
                          <div className="k-meta">{[item.category, item.size].filter(Boolean).join(", ")}</div>
                          {item.desc && <p className="k-sub line-clamp-1">{item.desc}</p>}
                          {item.isDownloadable === false && (
                            <span className="k-meta flex items-center gap-1">
                              <Lock className="size-3.5" /> শুধু দেখা যাবে
                            </span>
                          )}
                        </div>
                        {item.fileUrl ? (
                          <Btn size="sm" href={item.fileUrl} external>
                            খুলুন
                          </Btn>
                        ) : (
                          <span className="k-meta">লিংক নেই</span>
                        )}
                        <MoreMenu
                          label={`${item.title}: আরও কাজ`}
                          items={[item.resourceId && { icon: Trash2, label: "মুছে ফেলুন", danger: true, disabled: deletingKey === `${course.courseId}:${item.resourceId}`, onSelect: () => handleDeleteResource(item) }]}
                        />
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <DetailPane open={formOpen} onClose={() => setFormOpen(false)} label="নতুন রিসোর্স">
              <h2 className="k-h2 mb-3.5">নতুন রিসোর্স</h2>
              <form onSubmit={handleAddResource} className="space-y-4">
                <FormField label="ফাইল বা Google Drive লিংক" type="url" required placeholder="https://drive.google.com/…" value={form.fileUrl} onChange={set("fileUrl")} hint="লিংকটি যেন সবার জন্য খোলা থাকে।" />
                <FormField label="নাম" required maxLength={200} placeholder="গুন্নাহ ও মাদ্দের শিট" value={form.title} onChange={set("title")} />
                <div className="grid grid-cols-2 gap-3">
                  <FormField label="ধরন" value={form.format} onChange={set("format")} options={FORMATS} />
                  <FormField label="সাইজ" maxLength={30} placeholder="২.৫ MB" value={form.size} onChange={set("size")} />
                </div>
                <FormField label="বিভাগ" value={form.category} onChange={set("category")} options={categories.map((c) => [c, c])} />
                <FormField label="কোন ব্যাচ" required value={form.courseId} onChange={set("courseId")} options={[...courses.map((c) => [c.courseId, courseShort(c)]), ["all", `সব ব্যাচ (${bn(courses.length)}টি)`]]} />
                <FormField label="ছোট বিবরণ" rows={2} maxLength={1000} value={form.desc} onChange={set("desc")} />
                <label className="flex cursor-pointer items-center gap-3">
                  <input type="checkbox" checked={form.isDownloadable} onChange={(e) => set("isDownloadable")(e.target.checked)} className="size-5 accent-brand" /> ট্রেইনি ডাউনলোড করতে পারবেন
                </label>
                <FlashMessage flash={formFlash.flash} onClose={formFlash.clear} />
                <Btn v="p" type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? "যোগ হচ্ছে…" : "যোগ করুন"}
                </Btn>
              </form>
            </DetailPane>
          </div>
        </>
      )}
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
