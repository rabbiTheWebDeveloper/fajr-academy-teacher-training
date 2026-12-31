import { publicSettings } from '@/lib/public-settings'
import { CourseModel } from '@/model/course-model'
import { SettingModel } from '@/model/setting-model'
import { dbConnect } from '@/service/mongo'

/* Shown until the admin fills in the settings or the course, and when the database is unreachable. */
const DEFAULT_SETTINGS = {
  instituteName: 'Fajr Academy',
  coursePrice: 1000,
  regularCoursePrice: 2500,
  admissionStatus: 'open', // 'open' | 'waitlist' | 'closed'
}
const DATES = { men: '২০ সেপ্টেম্বর ২০২৬', women: '২১ সেপ্টেম্বর ২০২৬' }

// Plain JSON so Mongo ObjectIds / Dates never leak into rendered props.
const toPlain = (value) => JSON.parse(JSON.stringify(value))

export async function getMainPageData() {
  let courses = []
  let settingsDoc = null
  try {
    await dbConnect()
    ;[courses, settingsDoc] = await Promise.all([
      // Only what the form shows; class links and resources are for enrolled trainees.
      CourseModel.find({ isPublished: true }).select('courseId track name fee orientationDate').sort({ createdAt: 1 }).lean(),
      SettingModel.findOne({ key: 'system_settings' }).lean(),
    ])
  } catch (err) {
    console.error('Error fetching /main page data:', err)
  }

  courses = toPlain(courses || [])
  const men = courses.find((c) => c.track === 'men' || c.courseId === 'TOT-MEN')
  const women = courses.find((c) => c.track === 'women' || c.courseId?.includes('WOMEN'))
  return {
    // Only public keys: the raw settings document holds gateway credentials.
    settings: toPlain(publicSettings({ ...DEFAULT_SETTINGS, ...(settingsDoc || {}) })),
    courses,
    dates: [...new Set([men?.orientationDate || DATES.men, women?.orientationDate || DATES.women])],
  }
}
