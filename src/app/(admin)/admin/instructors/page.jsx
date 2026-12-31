import { dbConnect } from "@/service/mongo";
import { InstructorModel } from "@/model/instructor-model";
import { CourseModel } from "@/model/course-model";
import { TotModel } from "@/model/tot-model";
import { withCourseState } from "@/lib/course-state";
import { parseSchedule, sessionState } from "@/app/(tot)/_shared/schedule";
import { toPlain } from "@/lib/query-helpers";
import AdminInstructorsClient from "./AdminInstructorsClient";
import { requireAdminPage } from "../../_shared/server";

export const metadata = {
  title: "ইনস্ট্রাক্টর ও ট্রেইনার প্যানেল | অ্যাডমিন প্যানেল",
  description: "Fajr Academy Senior Trainer Faculty, Profiles & Coordinator Management.",
};

export const dynamic = "force-dynamic";

export default async function AdminInstructorsPage() {
  await requireAdminPage("instructors"); // redirects when the role may not open this page

  let initialInstructors = [];
  let loadError = null;
  const now = new Date().getTime();
  let teaching = {}; // trainer name → { count, next: { at, title } | null }
  let trainees = {}; // batch code → number of trainees

  try {
    await dbConnect();
    // InstructorModel ("instructors" collection). Nothing is seeded here.
    const data = await InstructorModel.find({})
      .sort({ createdAt: -1 })
      .select("-password -resetPasswordToken -resetPasswordExpires")
      .lean();
    initialInstructors = toPlain(data);

    const [courses, perTrack] = await Promise.all([
      CourseModel.find({}).select("courseId curriculum publishState status").lean(),
      TotModel.aggregate([{ $match: { track: { $nin: ["", null] } } }, { $group: { _id: "$track", n: { $sum: 1 } } }]),
    ]);
    trainees = Object.fromEntries(perTrack.map((t) => [t._id, t.n]));
    for (const course of courses.map(withCourseState)) {
      if (course.publishState === "draft" || course.publishState === "archived") continue;
      for (const m of course.curriculum || []) {
        if (!m.trainerName || m.sessionStatus === "cancelled") continue;
        const row = (teaching[m.trainerName] ||= { count: 0, next: null });
        row.count += 1;
        const when = parseSchedule(m.sessionDate || m.liveDate, m.sessionTime);
        const state = sessionState(when, now, m.sessionStatus);
        if (when && (state === "upcoming" || state === "live") && (!row.next || when.at < row.next.when.at)) row.next = { when, title: m.title };
      }
    }
  } catch (error) {
    console.error("Error fetching instructors:", error);
    loadError = "ডাটাবেজের সাথে সংযোগ করা যায়নি — ইনস্ট্রাক্টর তালিকা লোড হয়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।";
  }

  return <AdminInstructorsClient now={now} teaching={teaching} trainees={trainees} initialInstructors={initialInstructors} loadError={loadError} />;
}
