"use client";

import { useState } from "react";
import { BookOpen, Download, ExternalLink, Play, SearchX } from "lucide-react";
import FileIcon from "@/components/kit/FileIcon";
import { Btn, Empty, SearchBox } from "@/components/kit";
import PaymentRequiredCard from "../_shared/PaymentRequiredCard";
import { usableLink } from "../_shared/format";

const pill = (on) => `k-btn sm ${on ? "!border-ink !bg-ink !text-surface" : ""}`;

/** What opening the file means: a video is watched, a view-only file is read, the rest is downloaded. */
function action(item) {
  const format = String(item.format || "").toUpperCase();
  if (format === "VIDEO") return ["দেখুন", Play];
  if (item.isDownloadable === false) return ["পড়ুন", BookOpen];
  return ["DRIVE", "LINK"].includes(format) ? ["খুলুন", ExternalLink] : ["ডাউনলোড", Download];
}

/** Study materials of the trainee's enrolled course(s) only. */
export default function MaterialsClient({ materials = [], courses = [], paid = false, primaryCourseId = "", lastAttempt = null }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [courseId, setCourseId] = useState("all");

  const inCourse = courseId === "all" ? materials : materials.filter((m) => m.courseId === courseId);
  // Categories that actually exist in this trainee's materials.
  const categories = [...new Set(materials.map((m) => m.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "bn"));
  const term = search.trim().toLowerCase();
  const list = inCourse.filter(
    (m) => (category === "all" || m.category === category) && (!term || [m.title, m.desc, m.category, m.courseName].some((v) => String(v || "").toLowerCase().includes(term)))
  );
  const reset = () => {
    setSearch("");
    setCategory("all");
    setCourseId("all");
  };
  const hasFiles = paid && materials.length > 0;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div>
          <h1 className="k-h1">স্টাডি বুকস</h1>
          <p className="text-ink-2">আপনার কোর্সের শিট, স্লাইড ও লেসন প্ল্যান</p>
        </div>
        {hasFiles && (
          <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
            {courses.length > 1 && (
              <select value={courseId} onChange={(e) => setCourseId(e.target.value)} aria-label="কোর্স" className="k-inp sm:!w-56">
                <option value="all">সব কোর্স</option>
                {courses.map((c) => (
                  <option key={c.courseId} value={c.courseId}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <SearchBox value={search} onChange={setSearch} placeholder="ফাইল খুঁজুন" className="w-full sm:w-[300px]" />
          </div>
        )}
      </div>

      {!paid ? (
        <PaymentRequiredCard courseId={primaryCourseId} lastAttempt={lastAttempt} />
      ) : materials.length === 0 ? (
        <div className="k-card">
          <Empty icon={BookOpen} title="এখনো কোনো ফাইল দেওয়া হয়নি">প্রশিক্ষক শিট বা স্লাইড দিলে এখানেই পাবেন।</Empty>
        </div>
      ) : (
        <>
          {categories.length > 1 && (
            <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
              {["all", ...categories].map((c) => (
                <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={pill(category === c)}>
                  {c === "all" ? "সব" : c}
                </button>
              ))}
            </div>
          )}
          <div className="k-card">
            {list.length === 0 ? (
              <Empty icon={SearchX} title="এমন কোনো ফাইল নেই" action={<Btn onClick={reset}>সব ফাইল দেখুন</Btn>} />
            ) : (
              <ul className="divide-y divide-line-2 px-4 sm:px-6">
                {list.map((item) => {
                  const url = usableLink(item.fileUrl);
                  const [label, icon] = action(item);
                  return (
                    <li key={item.key} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-4">
                      <FileIcon format={item.format} />
                      <div className="min-w-0 flex-1 max-sm:basis-[calc(100%-58px)]">
                        <h2 className="font-semibold leading-snug">{item.title}</h2>
                        <p className="k-sub">{[item.category, courses.length > 1 && item.courseName, item.format, item.size].filter(Boolean).join(", ")}</p>
                        {item.desc && <p className="k-sub mt-0.5 line-clamp-2">{item.desc}</p>}
                      </div>
                      {url ? (
                        <Btn size="sm" icon={icon} href={url} external className="max-sm:ml-[58px]">
                          {label}
                        </Btn>
                      ) : (
                        <span className="k-meta max-sm:ml-[58px]">ফাইল এখনো আসেনি</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
