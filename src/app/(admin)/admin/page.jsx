import { redirect } from "next/navigation";
import { dbConnect } from "@/service/mongo";
import { TotModel } from "@/model/tot-model";
import { CourseModel } from "@/model/course-model";
import { PaymentModel } from "@/model/payment-model";
import { EvaluationModel } from "@/model/evaluation-model";
import { NoticeModel } from "@/model/notice-model";
import { trackFilter, toPlain } from "@/lib/query-helpers";
import { hasPermission } from "@/lib/rbac";
import { withCourseState } from "@/lib/course-state";
import { dueLeadFilter, getAdminAccess } from "../_shared/server";
import AdminDashboardClient from "./AdminDashboardClient";

export const metadata = {
  title: "আজকের কাজ | অ্যাডমিন প্যানেল",
  description: "Fajr Academy TOT Enterprise Management Dashboard.",
};

export const dynamic = "force-dynamic";

const SAFE_PAYMENT = "-registrationData -rawResponse -loginIssuedAt";

const EMPTY_STATS = {
  totalTrainees: 0,
  paidTrainees: 0,
  pendingTrainees: 0,
  menTrainees: 0,
  womenTrainees: 0,
  pendingPayments: 0,
  pendingAmount: 0,
  oldestPendingAt: null,
  totalRevenue: 0,
  validPayments: 0,
  dueLeads: 0,
  dueInterested: 0,
  totalEvaluated: 0,
  averageScore: 0,
  hiredCount: 0,
  certifiedCount: 0,
  inReviewCount: 0,
  retakeCount: 0,
  inReview: [],
  recentPayments: [],
  notices: [],
  courses: [],
};

/**
 * Read-only: every number comes from the database, nothing is seeded or estimated.
 *
 * Role-wise: each group of queries runs only if the signed-in admin may read that module.
 * What a role may not read is never queried, so it never reaches the browser.
 */
async function loadDashboard(access) {
  await dbConnect();
  const can = (module) => hasPermission(access, module, "read");
  const zero = (v) => Promise.resolve(v);
  const canTots = can("tots");
  const canPayments = can("payments");
  const canEvaluations = can("evaluations");
  const canLeads = can("leads");
  const canCourses = can("classes") || can("courses");

  const [
    totalTrainees,
    paidTrainees,
    pendingTrainees,
    menTrainees,
    womenTrainees,
    pending,
    revenue,
    recentPayments,
    dueLeads,
    dueInterested,
    evalGroups,
    inReview,
    notices,
    courses,
  ] = await Promise.all([
    // --- TOT trainees ---
    canTots ? TotModel.countDocuments({}) : zero(0),
    // Same definitions as the instructor stats: paid = paid + free, pending = pending + failed.
    canTots ? TotModel.countDocuments({ paymentStatus: { $in: ["paid", "free"] } }) : zero(0),
    canTots ? TotModel.countDocuments({ paymentStatus: { $in: ["pending", "failed"] } }) : zero(0),
    canTots ? TotModel.countDocuments(trackFilter("men")) : zero(0),
    canTots ? TotModel.countDocuments(trackFilter("women")) : zero(0),
    // --- Payments ---
    canPayments
      ? PaymentModel.aggregate([
          { $match: { status: "PENDING" } },
          { $group: { _id: null, count: { $sum: 1 }, total: { $sum: { $ifNull: ["$amount", 0] } }, oldest: { $min: "$createdAt" } } },
        ])
      : zero([]),
    // Net verified revenue: VALID payments minus any partial refund already sent.
    canPayments
      ? PaymentModel.aggregate([
          { $match: { status: "VALID" } },
          {
            $group: {
              _id: null,
              total: { $sum: { $subtract: [{ $ifNull: ["$amount", 0] }, { $ifNull: ["$refund.amount", 0] }] } },
              count: { $sum: 1 },
            },
          },
        ])
      : zero([]),
    canPayments ? PaymentModel.find().sort({ createdAt: -1 }).limit(5).select(SAFE_PAYMENT).lean() : zero([]),
    // --- Leads whose follow-up is due ---
    canLeads ? dueLeadFilter().then((f) => PaymentModel.countDocuments(f)) : zero(0),
    canLeads ? dueLeadFilter().then((f) => PaymentModel.countDocuments({ $and: [f, { leadStatus: "interested" }] })) : zero(0),
    // --- Evaluations ---
    canEvaluations
      ? EvaluationModel.aggregate([{ $group: { _id: "$qualificationStatus", count: { $sum: 1 }, score: { $sum: { $ifNull: ["$totalScore", 0] } } } }])
      : zero([]),
    canEvaluations
      ? EvaluationModel.find({ qualificationStatus: "in-review" }).sort({ updatedAt: -1 }).limit(2).select("traineeName totalScore").lean()
      : zero([]),
    // --- Notices ---
    can("announcements") ? NoticeModel.find().sort({ isPinned: -1, createdAt: -1 }).limit(20).lean() : zero([]),
    // --- Batches for the horizon ---
    canCourses
      ? CourseModel.find()
          .select("courseId name tag track orientationDate orientationTime meetLink instructor publishState isPublished curriculum")
          .sort({ createdAt: 1 })
          .lean()
      : zero([]),
  ]);

  const evalCount = (id) => evalGroups.find((g) => g._id === id)?.count || 0;
  const totalEvaluated = evalGroups.reduce((n, g) => n + g.count, 0);

  return toPlain({
    totalTrainees,
    paidTrainees,
    pendingTrainees,
    menTrainees,
    womenTrainees,
    pendingPayments: pending[0]?.count || 0,
    pendingAmount: pending[0]?.total || 0,
    oldestPendingAt: pending[0]?.oldest || null,
    totalRevenue: revenue[0]?.total || 0,
    validPayments: revenue[0]?.count || 0,
    dueLeads,
    dueInterested,
    totalEvaluated,
    averageScore: totalEvaluated ? evalGroups.reduce((n, g) => n + g.score, 0) / totalEvaluated : 0,
    hiredCount: evalCount("hired"),
    certifiedCount: evalCount("certified"),
    inReviewCount: evalCount("in-review"),
    retakeCount: evalCount("retake-needed"),
    inReview,
    recentPayments,
    notices,
    courses: courses
      .map((c) => withCourseState(c))
      .filter((c) => c.publishState === "published" && (c.curriculum || []).length > 0)
      .map((c) => ({
        courseId: c.courseId,
        name: c.name,
        orientationDate: c.orientationDate,
        orientationTime: c.orientationTime,
        meetLink: c.meetLink,
        instructor: c.instructor,
        curriculum: c.curriculum.map((m) => ({
          _id: m._id,
          moduleNo: m.moduleNo,
          sessionBadge: m.sessionBadge,
          title: m.title,
          trainerName: m.trainerName,
          sessionDate: m.sessionDate,
          sessionTime: m.sessionTime,
          liveDate: m.liveDate,
          meetLink: m.meetLink,
          sessionStatus: m.sessionStatus,
        })),
      })),
  });
}

export default async function AdminDashboardPage({ searchParams }) {
  const { access } = await getAdminAccess();
  if (!access) redirect("/login?redirect=/admin");

  // ?error=no_access is set when a role is sent back from a page it may not open.
  const { error } = (await searchParams) || {};

  let stats = EMPTY_STATS;
  let loadError = null;

  try {
    stats = await loadDashboard(access);
  } catch (err) {
    console.error("Admin dashboard data fetch error:", err);
    loadError = "ডাটাবেজের সাথে সংযোগ করা যায়নি — ড্যাশবোর্ডের সংখ্যাগুলো লোড হয়নি। কিছুক্ষণ পর পেজটি রিফ্রেশ করুন।";
  }

  // The server clock is passed down so server and browser render the same "আজ" / "৩১ মিনিট আগে".
  const now = new Date().getTime();

  return <AdminDashboardClient stats={stats} now={now} loadError={loadError} notice={error === "no_access" ? "no_access" : null} />;
}
