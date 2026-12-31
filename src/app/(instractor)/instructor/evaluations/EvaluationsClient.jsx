'use client';

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Award, ChevronLeft, Trash2, User } from "lucide-react";
import PageHeader from "@/components/panel/PageHeader";
import FormField from "@/components/panel/FormField";
import MoreMenu from "@/components/panel/MoreMenu";
import { RESULT_CHIP } from "@/components/kit/Scores";
import { Avatar, Btn, Empty, SearchBox, bn } from "@/components/kit";
import { batchName, batchShort } from "@/lib/batch";
import { dateTime } from "@/lib/horizon";
import ErrorBanner from "../../_shared/ErrorBanner";
import { GradeScale, ScoreInputs, ScoreTotal } from "../../_shared/ScoreInputs";
import { FlashMessage, useFlash } from "../../_shared/Flash";
import { Toast, useConfirm, useToast } from "../../_shared/feedback";
import { apiFetch } from "../../_shared/api";
import { EMPTY_SCORES, SCORE_KEYS, scoresFrom } from "../../_shared/utils";

/** Latest evaluation per trainee (list is kept newest-first). */
const latestFor = (evaluations, traineeId) => (traineeId ? evaluations.find((e) => e.traineeId === traineeId) || null : null);
const isWomen = (track) => /WOMEN/i.test(track || "");

const FILTERS = {
  all: () => true,
  men: (t) => t.track === "TOT-MEN",
  women: (t) => isWomen(t.track),
  ...Object.fromEntries(Object.keys(RESULT_CHIP).map((k) => [k, (t, ev) => ev?.qualificationStatus === k])),
};

function PersonRow({ person, sub, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active || undefined}
      className={`flex w-full cursor-pointer items-center gap-3 border-b border-line-2 px-4 py-2.5 text-left last:border-0 ${active ? "xl:bg-brand-soft" : "hover:bg-sunk"}`}
    >
      <Avatar name={person.fullName} src={person.avatar} size={34} className={active ? "xl:!bg-surface" : ""} />
      <span className="min-w-0">
        <span className="block truncate font-semibold leading-snug">{person.fullName}</span>
        <span className="k-meta">{sub}</span>
      </span>
    </button>
  );
}

export default function EvaluationsClient({
  initialEvaluations = [],
  trainees = [],
  currentUser = { id: "", email: "", isAdmin: false },
  initialTraineeId = "",
  loadError = null,
}) {
  const router = useRouter();
  const [evaluations, setEvaluations] = useState(initialEvaluations);
  // On wide screens the first person waiting is open; on phones the list comes first.
  const [firstId] = useState(() => initialTraineeId || trainees.find((t) => !latestFor(initialEvaluations, t._id))?._id || trainees[0]?._id || "");
  const [selectedId, setSelectedId] = useState(firstId);
  const [formOpen, setFormOpen] = useState(Boolean(initialTraineeId));
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");

  // Existing scores for a trainee, otherwise 0 (never a made-up default)
  const [scores, setScores] = useState(() => scoresFrom(latestFor(initialEvaluations, firstId)));
  const [remarks, setRemarks] = useState(() => latestFor(initialEvaluations, firstId)?.remarks || "");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const formFlash = useFlash(8000);
  const { toast, showToast, hideToast } = useToast();
  const { confirm, confirmDialog } = useConfirm();

  // Newest evaluation per trainee, plus people who were marked but whose account is gone.
  const latest = useMemo(() => {
    const map = new Map();
    for (const e of evaluations) if (!map.has(e.traineeId)) map.set(e.traineeId, e);
    return map;
  }, [evaluations]);
  const people = useMemo(() => {
    const known = new Set(trainees.map((t) => t._id));
    const gone = [...latest.values()]
      .filter((e) => !known.has(e.traineeId))
      .map((e) => ({ _id: e.traineeId, fullName: e.traineeName, phone: e.traineePhone, email: e.traineeEmail, track: e.track }));
    return [...trainees, ...gone];
  }, [trainees, latest]);

  const q = query.trim().toLowerCase();
  const visible = people.filter(
    (t) => FILTERS[filter](t, latest.get(t._id)) && (!q || (t.fullName || "").toLowerCase().includes(q) || (t.email || "").toLowerCase().includes(q) || (t.phone || "").includes(q))
  );
  const waiting = visible.filter((t) => !latest.has(t._id));
  const done = visible.filter((t) => latest.has(t._id)).sort((a, b) => (latest.get(b._id).totalScore || 0) - (latest.get(a._id).totalScore || 0));

  const selected = people.find((t) => t._id === selectedId) || null;
  const existing = latest.get(selectedId) || null;
  const saved = scoresFrom(existing);
  const dirty = Boolean(selected) && (SCORE_KEYS.some((k) => scores[k] !== saved[k]) || remarks.trim() !== (existing?.remarks || "").trim());
  const nextWaiting = people.find((t) => t._id !== selectedId && !latest.has(t._id));
  const canDelete = existing && (currentUser.isAdmin || (existing.instructorId && existing.instructorId === currentUser.id) || (existing.instructorEmail && existing.instructorEmail === currentUser.email));

  const leaveOk = async () => !dirty || (await confirm("যে নম্বর বদলেছেন তা এখনো সংরক্ষণ করা হয়নি।", { tone: "warning", title: "সংরক্ষণ না করে চলে যাবেন?", confirmLabel: "হ্যাঁ, বাদ দিন" }));

  const select = async (id) => {
    if (id !== selectedId) {
      if (!(await leaveOk())) return;
      const ev = latest.get(id);
      setSelectedId(id);
      setScores(scoresFrom(ev));
      setRemarks(ev?.remarks || "");
      formFlash.clear();
    }
    setFormOpen(true);
    window.scrollTo({ top: 0 });
  };

  // Server derives evaluator + course from the session / trainee.
  const handleSave = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    formFlash.clear();
    try {
      const data = await apiFetch("/api/instructor/evaluations", { method: "POST", body: { traineeId: selectedId, scores, remarks } });
      if (data.evaluation) {
        setEvaluations((list) => [data.evaluation, ...list.filter((x) => x._id !== data.evaluation._id)]);
        setScores(scoresFrom(data.evaluation));
        setRemarks(data.evaluation.remarks || "");
      }
      formFlash.show("success", "নম্বর সংরক্ষণ হয়েছে। ট্রেইনি এখন ফলাফল দেখতে পাবেন।");
      router.refresh(); // menu badge
    } catch (err) {
      formFlash.show("error", err.message || "নম্বর সংরক্ষণ করা যায়নি।");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!(await confirm(`"${existing.traineeName}"-এর নম্বর মুছে ফেলবেন? ট্রেইনি আর এই ফলাফল দেখতে পাবেন না।`, { tone: "danger", title: "নম্বর মুছে ফেলবেন?" }))) return;
    setDeleting(true);
    try {
      const data = await apiFetch(`/api/instructor/evaluations?id=${encodeURIComponent(existing._id)}`, { method: "DELETE" });
      setEvaluations((list) => list.filter((x) => x._id !== existing._id));
      setScores({ ...EMPTY_SCORES });
      setRemarks("");
      formFlash.clear();
      showToast(data.message || "নম্বর মুছে ফেলা হয়েছে।");
      router.refresh();
    } catch (err) {
      showToast(err.message || "নম্বর মুছে ফেলা যায়নি।", "error");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      {confirmDialog}
      <PageHeader title="মূল্যায়ন" sub="ডেমো ক্লাস দেখে ৪টি বিষয়ে ২৫ করে নম্বর দিন" />
      <ErrorBanner message={loadError} />

      {people.length === 0 ? (
        !loadError && (
          <div className="k-card">
            <Empty icon={Award} title="এখনো কোনো ট্রেইনি নেই">
              ট্রেইনি ভর্তি হলে এখানে নম্বর দেওয়া যাবে।
            </Empty>
          </div>
        )
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[280px_minmax(0,1fr)]">
          <nav aria-label="ট্রেইনি" className={`k-card overflow-hidden xl:sticky xl:top-5 ${formOpen ? "max-xl:hidden" : ""}`}>
            <div className="space-y-2.5 p-3.5">
              <SearchBox value={query} onChange={setQuery} placeholder="ট্রেইনি খুঁজুন" />
              <select value={filter} onChange={(e) => setFilter(e.target.value)} className="k-inp" aria-label="কাদের দেখাবে">
                <option value="all">সব ব্যাচ ও ফলাফল</option>
                <optgroup label="ব্যাচ">
                  <option value="men">পুরুষ ব্যাচ</option>
                  <option value="women">নারী ব্যাচ</option>
                </optgroup>
                <optgroup label="ফলাফল">
                  {Object.entries(RESULT_CHIP).map(([key, [text]]) => (
                    <option key={key} value={key}>
                      {text}
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
            <div className="overflow-y-auto xl:max-h-[calc(100dvh-10.5rem)]">
              {waiting.length > 0 && <h2 className="border-y border-line-2 bg-sunk px-4 py-2 text-sm font-semibold text-ink-2">বাকি, {bn(waiting.length)} জন</h2>}
              {waiting.map((t) => (
                <PersonRow key={t._id} person={t} sub={batchShort(t.track)} active={t._id === selectedId} onClick={() => select(t._id)} />
              ))}
              {done.length > 0 && <h2 className="border-y border-line-2 bg-sunk px-4 py-2 text-sm font-semibold text-ink-2">হয়ে গেছে, {bn(done.length)} জন</h2>}
              {done.map((t) => {
                const ev = latest.get(t._id);
                return <PersonRow key={t._id} person={t} sub={`${bn(ev.totalScore ?? 0)}, ${ev.grade}`} active={t._id === selectedId} onClick={() => select(t._id)} />;
              })}
              {visible.length === 0 && <p className="k-sub px-4 pb-6 pt-3 text-center">কাউকে পাওয়া যায়নি</p>}
            </div>
          </nav>

          {selected && (
            <form onSubmit={handleSave} className={`grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_290px] ${formOpen ? "" : "max-xl:hidden"}`}>
              <section className="k-card k-pad" aria-label={`${selected.fullName}: নম্বর`}>
                <button type="button" onClick={() => setFormOpen(false)} className="k-act mb-2 !w-auto !text-brand xl:hidden">
                  <ChevronLeft /> সব ট্রেইনি
                </button>
                <div className="flex items-center gap-3.5">
                  <Avatar name={selected.fullName} src={selected.avatar} size={48} />
                  <div className="min-w-0 flex-1">
                    <h2 className="k-h2 wrap-break-word">{selected.fullName}</h2>
                    <p className="k-sub">{[batchName(selected.track), selected.phone].filter(Boolean).join(", ")}</p>
                  </div>
                  {existing && (
                    <MoreMenu
                      label="আরও কাজ"
                      items={[canDelete && { icon: Trash2, label: "নম্বর মুছে ফেলুন", danger: true, disabled: deleting, onSelect: handleDelete }]}
                    />
                  )}
                </div>
                {existing && (
                  <p className="k-meta mt-3 flex items-center gap-1.5">
                    <User className="size-3.5" />
                    {[existing.instructorName, existing.evaluatedAt && dateTime(existing.evaluatedAt)].filter(Boolean).join(", ")}
                  </p>
                )}
                <ScoreInputs scores={scores} onChange={setScores} />
                <div className="border-t border-line-2 pt-[1.125rem]">
                  <FormField label="ট্রেইনির জন্য পরামর্শ" rows={4} maxLength={2000} value={remarks} onChange={setRemarks} placeholder="কোনটা ভালো হয়েছে, কোথায় আরও চর্চা দরকার" />
                </div>
              </section>

              <div className="space-y-5 lg:sticky lg:top-5">
                <section className="k-card k-pad">
                  <ScoreTotal scores={scores} />
                  <Btn v="p" size="lg" type="submit" className="mt-[1.125rem] w-full" disabled={isSubmitting || (Boolean(existing) && !dirty)}>
                    {isSubmitting ? "সংরক্ষণ হচ্ছে…" : "নম্বর সংরক্ষণ করুন"}
                  </Btn>
                  <p className="k-meta mt-2 text-center">এরপর ট্রেইনি ফলাফল দেখতে পাবেন</p>
                  <FlashMessage flash={formFlash.flash} onClose={formFlash.clear} className="mt-3" />
                  {existing && !dirty && nextWaiting && (
                    <button type="button" onClick={() => select(nextWaiting._id)} className="k-act mt-2 !text-brand">
                      <span className="min-w-0 flex-1 truncate">পরেরজন: {nextWaiting.fullName}</span>
                      <ArrowRight />
                    </button>
                  )}
                </section>
                <section className="k-card k-pad max-lg:hidden" aria-label="গ্রেডের হিসাব">
                  <GradeScale scores={scores} />
                </section>
              </div>
            </form>
          )}
        </div>
      )}
      <Toast toast={toast} onClose={hideToast} />
    </div>
  );
}
