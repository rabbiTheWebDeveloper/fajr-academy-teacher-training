'use client';

import { useEffect, useState } from "react";
import Modal from "@/components/panel/Modal";
import FormField from "@/components/panel/FormField";
import { Btn, bn } from "@/components/kit";
import { batchName } from "@/lib/batch";
import { ScoreInputs, ScoreTotal } from "./ScoreInputs";
import { apiFetch, isAbort } from "./api";
import { FlashMessage, useFlash } from "./Flash";
import { scoresFrom } from "./utils";

/**
 * Quick rubric grading for one trainee. Mount with key={trainee._id} so the form
 * re-initialises per trainee. Prefills the trainee's saved scores (else 0) and loads
 * the saved remarks, so re-grading never wipes them.
 *
 * onSaved(evaluation, message) receives the evaluation returned by POST /api/instructor/evaluations.
 */
export default function QuickEvalModal({ trainee, onClose, onSaved }) {
  const hasExisting = Boolean(trainee?.evaluation);
  const [scores, setScores] = useState(() => scoresFrom(trainee?.evaluation));
  const [remarks, setRemarks] = useState("");
  const [prevState, setPrevState] = useState(hasExisting ? "loading" : "none"); // loading | loaded | failed | none
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { flash, show } = useFlash(2500);

  // Previously saved remarks are not part of the trainee list payload — fetch them.
  useEffect(() => {
    if (!hasExisting || !trainee?._id) return undefined;
    const ctrl = new AbortController();
    apiFetch(`/api/instructor/evaluations?traineeId=${encodeURIComponent(trainee._id)}`, { signal: ctrl.signal })
      .then((data) => {
        const latest = data.evaluations?.[0];
        if (latest) {
          setRemarks((current) => current || latest.remarks || "");
        }
        setPrevState("loaded");
      })
      .catch((err) => {
        if (!isAbort(err)) setPrevState("failed");
      });
    return () => ctrl.abort();
  }, [hasExisting, trainee?._id]);

  if (!trainee) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const data = await apiFetch("/api/instructor/evaluations", {
        method: "POST",
        body: { traineeId: trainee._id, scores, remarks },
      });
      show("success", data.message || "মূল্যায়ন সংরক্ষিত হয়েছে।");
      onSaved?.(data.evaluation, data.message);
      setTimeout(() => onClose?.(), 1200);
    } catch (err) {
      show("error", err.message || "মূল্যায়ন সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal title={trainee.fullName} sub={[batchName(trainee.track), trainee.phone].filter(Boolean).join(", ")} width="max-w-xl" onClose={onClose}>
      <form onSubmit={handleSubmit}>
        {hasExisting && <p className="k-sub mb-1">আগের নম্বর {bn(trainee.evaluation.totalScore)}, গ্রেড {trainee.evaluation.grade}। সংরক্ষণ করলে নতুন নম্বর বসবে।</p>}
        <ScoreInputs scores={scores} onChange={setScores} compact />
        <div className="my-4 rounded-xl bg-sunk p-4">
          <ScoreTotal scores={scores} compact />
        </div>
        <FormField
          label="ট্রেইনির জন্য পরামর্শ"
          rows={3}
          maxLength={2000}
          value={remarks}
          onChange={setRemarks}
          placeholder="কোনটা ভালো হয়েছে, কোথায় আরও চর্চা দরকার"
          hint={prevState === "loading" ? "আগের পরামর্শ লোড হচ্ছে…" : null}
          error={prevState === "failed" ? "আগের পরামর্শ আনা যায়নি। সংরক্ষণ করলে এই ঘরের লেখাই থাকবে।" : null}
        />
        <FlashMessage flash={flash} className="mt-4" />
        <div className="mt-5 flex justify-end gap-2.5">
          <Btn onClick={onClose}>বাতিল</Btn>
          <Btn v="p" type="submit" disabled={isSubmitting || prevState === "loading"}>
            {isSubmitting ? "সংরক্ষণ হচ্ছে…" : "নম্বর সংরক্ষণ করুন"}
          </Btn>
        </div>
      </form>
    </Modal>
  );
}
