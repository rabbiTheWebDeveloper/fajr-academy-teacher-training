/** Batch names as people say them. Track codes (TOT-MEN …) stay in the data and the exports. */
const isWomen = (track) => /WOMEN/i.test(track || "");

/** পুরুষ / নারী ০১৪ / নারী — for table cells and one-line summaries. */
export function batchShort(track) {
  if (!track) return "ব্যাচ নেই";
  if (track === "TOT-WOMEN-014") return "নারী ০১৪";
  if (isWomen(track)) return "নারী";
  if (track === "TOT-MEN") return "পুরুষ";
  if (track === "all") return "সব ব্যাচ";
  return track === "general" ? "সাধারণ" : track;
}

/** পুরুষ ব্যাচ / নারী ব্যাচ ০১৪ */
export function batchName(track) {
  if (track === "TOT-WOMEN-014") return "নারী ব্যাচ ০১৪";
  if (track === "TOT-MEN" || track === "TOT-WOMEN") return `${batchShort(track)} ব্যাচ`;
  return batchShort(track);
}

/** Short name of a course: the two official batches by batch, any other course by its own name. */
export const courseShort = (course) => (["TOT-MEN", "TOT-WOMEN-014"].includes(course?.courseId) ? batchName(course.courseId) : course?.name || course?.courseId || "কোর্স");

/** Badge text + tone for a payment record status (PaymentModel.status). */
export const PAYMENT_CHIP = {
  VALID: ["যাচাই হয়েছে", "g"],
  PENDING: ["যাচাই বাকি", "a"],
  FAILED: ["ব্যর্থ", "r"],
  CANCELLED: ["বাতিল", ""],
  UNATTEMPTED: ["অসম্পূর্ণ", ""],
  EXPIRED: ["মেয়াদ শেষ", ""],
  INVALID: ["অবৈধ", "r"],
  REFUNDED: ["ফেরত", "b"],
};

/** Badge text + tone for a trainee's payment state. */
export const TRAINEE_PAYMENT_CHIP = {
  paid: ["পরিশোধিত", "g"],
  free: ["ফ্রি", "b"],
  pending: ["বাকি", "a"],
  failed: ["ব্যর্থ", "r"],
};
