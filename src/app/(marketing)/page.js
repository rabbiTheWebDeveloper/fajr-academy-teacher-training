import { Check, Mail, MessageCircle, Plus } from 'lucide-react'
import { Avatar, Chip, bn, taka } from '@/components/kit'
import { BASE_URL } from '@/constant'
import { MEN_TOT_CURRICULUM, WOMEN_TOT_CURRICULUM } from '@/constant/course-defaults'
import { DEFAULT_INSTRUCTORS } from '@/constant/instructor-defaults'
import { getSessionUser } from '@/lib/auth'
import { publicSettings } from '@/lib/public-settings'
import { accountTypeForRole, homeForRole } from '@/lib/roles'
import { CourseModel } from '@/model/course-model'
import { InstructorModel } from '@/model/instructor-model'
import { SettingModel } from '@/model/setting-model'
import { withLiveEnrolment } from '@/service/course-service'
import { dbConnect } from '@/service/mongo'
import AdmitLink from './AdmitLink'
import CourseSessions from './CourseSessions'
import EnrollmentCountdown from './EnrollmentCountdown'
import { HomeSky } from './HeroSky'
import MarketingNavbar, { Brand } from './MarketingNavbar'
import MobileActionBar from './MobileActionBar'
import RegistrationForm from './RegistrationForm'
import VideoButton from './VideoButton'
import { admissionState, seatLine } from './admission'
import { FACEBOOK_MESSENGER_URL } from './contact'
import { publicSessions, shortDate, shortTime, startDates } from './course-dates'

export const dynamic = 'force-dynamic'

const SITE_URL = `https://${BASE_URL}`
const PAGE_URL = `${SITE_URL}/`

/* ------------------------------------------------------------------ */
/*  Page-level SEO metadata                                            */
/* ------------------------------------------------------------------ */
export const metadata = {
  title: 'অনলাইন কুরআন টিচার ট্রেনিং ও জব অপরচুনিটি (TOT) — পুরুষ ও নারী ব্যাচ ২০২৬ | ফজর একাডেমি',
  description:
    'ফজর একাডেমির পক্ষ থেকে ১০,০০০+ শিক্ষার্থীর সফলতার ধারাবাহিকতায় এবার ৩,০০০+ শিক্ষক তৈরি করার লক্ষ্যে প্রফেশনাল কুরআন টিচার ট্রেনিং প্রোগ্রাম। পুরুষ ও নারী ব্যাচ। ৪টি প্রফেশনাল সেশন, সার্টিফিকেট ও মাসিক ১৫,০০০–২২,০০০ টাকা সম্মানী!',
  alternates: { canonical: PAGE_URL },
  openGraph: {
    title: 'অনলাইন কুরআন টিচার ট্রেনিং ২০২৬ (TOT - Men & Women) — ফজর একাডেমি',
    description:
      'ঘরে বসেই অনলাইনে ৪টি সেশনে প্রশিক্ষিত কুরআন টিচার হওয়ার সুযোগ। মাসিক ১৫,০০০-২২,০০০ টাকা সম্মানী, সার্টিফিকেট ও শিক্ষক নিয়োগ।',
    url: PAGE_URL,
    images: [{ url: '/og-image.jpg', width: 1200, height: 1200, alt: 'ফজর একাডেমি কুরআন টিচার ট্রেনিং' }],
  },
}

/* Shown until the admin fills in the settings or the course. */
const DEFAULTS = {
  instituteName: 'Fajr Academy',
  coursePrice: 1000,
  regularCoursePrice: 2500,
  currency: 'BDT',
  currentBatch: 'BATCH 2026',
  admissionStatus: 'open', // 'open' | 'waitlist' | 'closed'
  registrationOpen: true,
  orientationTime: 'রাত ৮:০০ টা – ৯:৩০ টা',
  supportEmail: 'support@fajracademy.io',
}

const BATCHES = {
  men: {
    key: 'men',
    label: 'পুরুষ ব্যাচ',
    name: 'Training of Trainers (TOT) - MEN BATCH',
    text: 'ঘরে বসে হালাল পেশা গড়তে চান যাঁরা',
    date: '২০ সেপ্টেম্বর ২০২৬',
    image: '/men-batch.jpg',
    video: 'UxzqLHfjrGc',
    curriculum: MEN_TOT_CURRICULUM,
  },
  women: {
    key: 'women',
    label: 'নারী ব্যাচ ০১৪',
    name: 'Training of Trainers (TOT) - WOMEN BATCH',
    text: 'পর্দা বজায় রেখে সম্পূর্ণ অনলাইনে',
    date: '২১ সেপ্টেম্বর ২০২৬',
    image: '/women-batch.jpg',
    video: 'zPXTzup-2ok',
    curriculum: WOMEN_TOT_CURRICULUM,
  },
}

const FACTS = [
  ['১০,০০০+', 'শিক্ষার্থী পড়েছেন'],
  ['৫০+ দেশ', 'থেকে পরিবার যুক্ত'],
  ['৪টি', 'লাইভ সেশন, এক মাসে'],
  ['১৫–২২ হাজার ৳', 'সম্ভাব্য মাসিক সম্মানী'],
]

const ELIGIBLE = [
  'শুদ্ধ ও স্পষ্ট উচ্চারণে কুরআন তিলাওয়াত পারেন',
  'প্রাথমিক ইংরেজি পড়তে ও বুঝতে পারেন',
  'ভালো ইন্টারনেট ও একটি ল্যাপটপ আছে',
  'হাফেজ বা আলেম হওয়া জরুরি নয়',
]

const WRAP = 'mx-auto w-full max-w-[1200px] px-5'
const TITLE = 'text-[1.75rem] font-bold leading-[1.3] sm:text-[2.375rem]'

/* ------------------------------------------------------------------ */
/*  Page Component (Server Component)                                  */
/* ------------------------------------------------------------------ */
export default async function TeacherRegistrationMarketingPage() {
  // A visitor who is already signed in gets a "ড্যাশবোর্ড" shortcut instead of "লগইন".
  // Token check only (no database), and never a reason for the page to fail.
  const session = await getSessionUser().catch(() => null)
  const account =
    session?.id && accountTypeForRole(session.role) ? { href: homeForRole(session.role) } : null

  let courses = []
  let settingsDoc = null
  let instructorsData = []

  try {
    await dbConnect()
    const [coursesResult, settingsResult, instructorsResult] = await Promise.all([
      // Class links and resources are for enrolled trainees only.
      CourseModel.find({ isPublished: true }).select("-meetLink -whatsappLink -resources").sort({ createdAt: 1 }).lean(),
      SettingModel.findOne({ key: 'system_settings' }).lean(),
      InstructorModel.find({ isActive: { $ne: false } })
        .sort({ rating: -1, experienceYears: -1 })
        .select('fullName designation specialization bio experienceYears rating gender avatar track')
        .limit(6)
        .lean(),
    ])

    courses = coursesResult || []
    // Real enrolment numbers (valid payments) for the seat line; the page still renders without them.
    try {
      courses = await withLiveEnrolment(courses)
    } catch (err) {
      console.error('Could not count live enrolment for the marketing page:', err)
    }
    settingsDoc = settingsResult ? JSON.parse(JSON.stringify(settingsResult)) : null
    instructorsData = instructorsResult || []
  } catch (err) {
    console.error('Error fetching marketing page data in page.js:', err)
  }

  // Only public keys: the raw settings document holds gateway credentials.
  const settings = publicSettings({ ...DEFAULTS, ...(settingsDoc || {}) })
  const coursePrice = settings.coursePrice || 1000
  const regularPrice = settings.regularCoursePrice || 2500

  const pick = (key, match) => {
    const course = courses.find(match) || {}
    const base = BATCHES[key]
    return {
      ...base,
      name: course.name || base.name,
      text: course.summary || base.text,
      fee: course.fee || coursePrice,
      date: course.orientationDate || base.date,
      time: course.orientationTime || settings.orientationTime,
      seats: seatLine(course, bn),
      sessions: publicSessions(course.curriculum?.length ? course.curriculum : base.curriculum),
    }
  }
  const men = pick('men', (c) => c.track === 'men' || c.courseId === 'TOT-MEN')
  const women = pick('women', (c) => c.track === 'women' || c.courseId?.includes('WOMEN'))
  const batches = [men, women]
  const instructors = JSON.parse(JSON.stringify(instructorsData.length ? instructorsData : DEFAULT_INSTRUCTORS)).map((i) => ({
    name: i.fullName,
    role: i.designation || 'Master Trainer',
    text: i.specialization || '',
    years: i.experienceYears,
    avatar: i.avatar || '',
  }))

  const admission = admissionState(settings)
  const fee = Math.min(...batches.map((b) => b.fee))

  /* Dynamic JSON-LD Structured Data */
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_URL}/#organization`,
        name: settings.instituteName || 'Fajr Academy',
        alternateName: 'ফজর একাডেমি',
        url: SITE_URL,
        logo: { '@type': 'ImageObject', url: `${SITE_URL}/favicon.ico`, width: 80, height: 80 },
        description: 'Balanced Education for Dunya and Akhirah — Online Quran Teacher Training in Bangladesh.',
        sameAs: [FACEBOOK_MESSENGER_URL, 'https://youtube.com/shorts/zPXTzup-2ok'],
      },
      {
        '@type': 'Course',
        '@id': `${PAGE_URL}#course-men`,
        name: men.name || 'Training of Trainers (TOT) – MEN',
        description: men.text || 'ছেলেদের জন্য ফজর একাডেমি অনলাইন কুরআন শিক্ষক প্রশিক্ষণ। ৪টি প্রফেশনাল সেশন, সার্টিফিকেট ও মাসিক ১৫,০০০–২২,০০০ টাকা সম্মানী।',
        url: PAGE_URL,
        provider: { '@type': 'Organization', name: 'Fajr Academy', sameAs: SITE_URL },
        educationalLevel: 'Intermediate',
        courseMode: ['Online'],
        inLanguage: 'bn',
        offers: {
          '@type': 'Offer',
          price: String(men.fee),
          priceCurrency: 'BDT',
          availability: 'https://schema.org/InStock',
          url: PAGE_URL,
        },
      },
      {
        '@type': 'Course',
        '@id': `${PAGE_URL}#course-women`,
        name: women.name || 'Training of Trainers (TOT) – WOMEN',
        description: women.text || 'দ্বীনে ফেরা আপুদের জন্য ফজর একাডেমি অনলাইন কুরআন শিক্ষক প্রশিক্ষণ। ৪টি প্রফেশনাল সেশন, সার্টিফিকেট ও মাসিক ১৫,০০০–২২,০০০ টাকা সম্মানী।',
        url: PAGE_URL,
        provider: { '@type': 'Organization', name: 'Fajr Academy', sameAs: SITE_URL },
        educationalLevel: 'Intermediate',
        courseMode: ['Online'],
        inLanguage: 'bn',
        offers: {
          '@type': 'Offer',
          price: String(women.fee),
          priceCurrency: 'BDT',
          availability: 'https://schema.org/InStock',
          url: PAGE_URL,
        },
      },
      {
        '@type': 'WebPage',
        '@id': PAGE_URL,
        url: PAGE_URL,
        name: 'কুরআন টিচার ট্রেনিং ও জব অপরচুনিটি (TOT) | ফজর একাডেমি',
        isPartOf: { '@id': `${SITE_URL}/#website` },
      },
    ],
  }

  const steps = [
    ['ফর্ম পূরণ করুন', 'এই তথ্য দিয়েই আপনার অ্যাকাউন্ট তৈরি হবে'],
    [`${taka(fee)} পেমেন্ট করুন`, 'বিকাশ, নগদ, রকেট বা কার্ড'],
    ['লগইন করে ক্লাসে যোগ দিন', 'ক্লাসের লিংক ও শিট সেখানেই পাবেন'],
  ]
  const faq = [
    ['ফি কত, কীভাবে দেব?', `একবারই ${taka(fee)}। বিকাশ, নগদ, রকেট বা কার্ডে SSLCommerz-এর নিরাপদ পেজে দেবেন। যাচাই হলেই কোর্স চালু হবে।`],
    ['ওরিয়েন্টেশন ক্লাস কবে?', `${batches.map((b) => `${b.label}: ${bn(b.date)}, ${shortTime(b.time)}`).join('। ')}।`],
    ['ল্যাপটপ না থাকলে কি আবেদন করা যাবে?', 'যাবে। তিলাওয়াত ও ইংরেজি ভালো হলে একাডেমির ডিভাইস সহায়তা চাইতে পারবেন।'],
    ['আমাকে কি হাফেজ বা আলেম হতে হবে?', 'না। শুদ্ধভাবে কুরআন পড়তে জানলে আর প্রাথমিক ইংরেজি বুঝলেই হবে।'],
    ['প্রথমবার নির্বাচিত না হলে কি সুযোগ শেষ?', 'না। নিয়মিত ট্রেনিং ও দক্ষতা বাড়ানোর কোর্সে থাকার সুযোগ পাবেন।'],
    ['মাসিক সম্মানী কেমন হবে?', 'ট্রেনিং শেষে শিক্ষক হিসেবে কাজের সুযোগ পেলে মাসে ১৫,০০০ থেকে ২২,০০০ টাকা।'],
  ]
  const joinText = admission.closed ? 'ভর্তির খবর দেখুন' : `${taka(fee)} দিয়ে ভর্তি হোন`

  return (
    <div className="marketing-root bg-surface text-ink antialiased">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <MarketingNavbar account={account} />

      <main>
        <section id="home">
          <HomeSky>
            <div className={`${WRAP} relative z-[1] pt-[104px] lg:pt-[140px]`}>
              <h1 className="max-w-[340px] text-[2.125rem] font-bold leading-[1.25] sm:max-w-[640px] sm:text-[3.25rem] lg:text-[3.875rem] lg:leading-[1.22]">
                ঘরে বসেই হয়ে উঠুন কুরআনের শিক্ষক
              </h1>
              <p className="mt-3 max-w-[540px] text-base leading-[1.6] sm:mt-4 sm:text-xl sm:leading-[1.6]">
                <span className="max-sm:hidden">শুদ্ধ তিলাওয়াত আর প্রাথমিক ইংরেজি জানলেই চলবে। ৪টি লাইভ সেশনে আমরা শেখাব কীভাবে অনলাইনে শিশুদের পড়াতে হয়।</span>
                <span className="sm:hidden">৪টি লাইভ সেশনে শিখুন কীভাবে অনলাইনে শিশুদের পড়াতে হয়।</span>
              </p>
              <div className="mt-7 flex gap-3.5 max-sm:hidden">
                <a href="#register" className="k-btn gold lg">
                  {joinText}
                </a>
                <a href="#curriculum" className="k-btn sky lg">
                  কারিকুলাম দেখুন
                </a>
              </div>
              <EnrollmentCountdown settings={settings} className="mt-4 max-w-[540px]" />
            </div>

            {/* Phones: first class, fee and the button on the ground, in reach of the thumb. */}
            <div className="absolute inset-x-0 bottom-0 z-[1] px-5 pb-6 sm:hidden">
              <div className="mb-3 flex items-end justify-between gap-3">
                <p>
                  <span className="block text-sm">প্রথম ক্লাস</span>
                  <b className="font-semibold">{startDates(batches.map((b) => b.date))}</b>
                </p>
                <p className="text-right leading-tight">
                  {regularPrice > fee && <s className="block text-sm">{taka(regularPrice)}</s>}
                  <b className="text-[1.375rem] font-bold">{taka(fee)}</b>
                </p>
              </div>
              <a href="#register" className="k-btn gold lg w-full">
                {admission.closed ? 'ভর্তির খবর দেখুন' : 'ভর্তি হোন'}
              </a>
            </div>
          </HomeSky>
          <div className="bg-navy text-white">
            <dl className={`${WRAP} grid grid-cols-2 gap-x-5 gap-y-6 pb-10 pt-4 lg:flex lg:justify-between`}>
              {FACTS.map(([value, label]) => (
                <div key={label} className="flex flex-col-reverse justify-end">
                  <dt className="text-[#c6cee8]">{label}</dt>
                  <dd className="text-[1.375rem] font-bold leading-[1.3] text-[#f3c969] sm:text-[1.75rem]">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="courses" className={`${WRAP} py-14 sm:py-[84px]`}>
          <h2 className={TITLE}>আপনার ব্যাচ বেছে নিন</h2>
          <p className="mb-7 mt-1 text-ink-2 sm:text-base">পুরুষ ও নারীদের আলাদা ব্যাচ, একই প্রশিক্ষণ।</p>
          <div className="grid gap-6 md:grid-cols-2">
            {batches.map((b) => (
              <article key={b.key} id={`course-${b.key}`} className="k-card flex flex-col overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.image} alt="" loading="lazy" className="h-[200px] w-full object-cover sm:h-[250px]" />
                <div className="flex flex-1 flex-col p-5 sm:p-7">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="text-[1.375rem] font-bold sm:text-[1.5625rem]">{b.label}</h3>
                    {b.seats.tone === 'urgent' && <Chip tone="a">{b.seats.text}</Chip>}
                  </div>
                  <p className="text-ink-2">{b.text}</p>
                  <dl className="mb-6 mt-4 flex flex-wrap gap-x-5 gap-y-3 sm:gap-x-8">
                    {[
                      ['প্রথম ক্লাস', shortDate(b.date)],
                      ['সময়', shortTime(b.time)],
                      ['একবারই ফি', taka(b.fee)],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-[0.8125rem] text-ink-3">{k}</dt>
                        <dd className="font-semibold sm:text-base">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-auto flex gap-2.5">
                    <AdmitLink track={b.key} className="k-btn p lg min-w-0 flex-1">
                      {admission.closed ? 'ভর্তির খবর দেখুন' : `${b.label.replace(' ০১৪', '')}ে ভর্তি হোন`}
                    </AdmitLink>
                    <VideoButton videoId={b.video} title={`${b.label}, পরিচিতি ভিডিও`} />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section id="curriculum" className="bg-canvas">
          <div className={`${WRAP} grid gap-x-[72px] gap-y-7 py-14 sm:py-[84px] lg:grid-cols-[360px_minmax(0,1fr)]`}>
            <div>
              <h2 className={TITLE}>এক মাসে যা শিখবেন</h2>
              <p className="mt-2 text-ink-2 sm:text-base">প্রতিটি ক্লাস লাইভ। মিস করলে রেকর্ডিং দেখতে পারবেন আজীবন।</p>
            </div>
            <CourseSessions batches={batches.map(({ key, label, sessions }) => ({ key, label, sessions }))} />
          </div>
        </section>

        <section id="instructors" className={`${WRAP} py-14 sm:py-[84px]`}>
          <div className="flex flex-col gap-8 md:flex-row md:items-center lg:gap-16">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/founder.jpg" alt="হাফেজ মাওলানা মুহাম্মদ ফারাবী চৌধুরী" loading="lazy" className="h-[340px] w-full max-w-[340px] shrink-0 rounded-2xl object-cover object-top sm:h-[420px] md:w-[300px] lg:w-[340px]" />
            <div>
              <blockquote className="text-[1.375rem] font-semibold leading-[1.6] sm:text-[1.875rem]">“তোমাদের মধ্যে সর্বোত্তম ব্যক্তি সে, যে নিজে কুরআন শেখে এবং অন্যকে শেখায়।”</blockquote>
              <p className="mt-1.5 text-ink-2">সহীহ বুখারী ৫০২৭</p>
              <p className="mt-5 max-w-[620px] sm:text-base">
                আপনি যদি শুদ্ধভাবে কুরআন তিলাওয়াত ও বেসিক ইংরেজি জানেন, এই প্রশিক্ষণ আপনাকে একটি সম্মানজনক হালাল শিক্ষকতা পেশায় যুক্ত করবে ইনশাআল্লাহ।
              </p>
              <p className="mt-5 font-bold sm:text-base">হাফেজ মাওলানা মুহাম্মদ ফারাবী চৌধুরী</p>
              <p className="text-ink-2">প্রতিষ্ঠাতা, ফজর একাডেমি</p>
            </div>
          </div>

          <h3 className="mb-1 mt-12 text-[1.375rem] font-bold">যাঁরা শেখাবেন</h3>
          <ul className="grid gap-x-12 md:grid-cols-2">
            {instructors.map((i) => (
              <li key={i.name} className="flex gap-4 border-b border-line py-5">
                <Avatar name={i.name} src={i.avatar} size={52} />
                <div className="min-w-0">
                  <p className="font-semibold sm:text-base">{i.name}</p>
                  <p className="text-ink-2">
                    {i.role}
                    {i.years > 0 && `, ${bn(i.years)} বছরের অভিজ্ঞতা`}
                  </p>
                  {i.text && <p className="mt-0.5 text-sm text-ink-2">{i.text}</p>}
                </div>
              </li>
            ))}
          </ul>
        </section>

        <div className="bg-canvas">
          <div className={`${WRAP} grid gap-x-16 gap-y-12 py-14 sm:py-[84px] lg:grid-cols-2`}>
            <section id="eligibility">
              <h2 className="mb-4 text-[1.625rem] font-bold leading-[1.3] sm:text-[2.125rem]">কারা আবেদন করতে পারবেন</h2>
              <ul>
                {ELIGIBLE.map((text) => (
                  <li key={text} className="flex gap-3 py-2 sm:text-base">
                    <Check aria-hidden strokeWidth={2.6} className="mt-0.5 size-[21px] shrink-0 text-good" />
                    {text}
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl bg-sun-soft px-5 py-4">
                <p className="font-semibold text-sun-ink">ল্যাপটপ নেই?</p>
                <p>তিলাওয়াত ও ইংরেজি ভালো হলে একাডেমির ডিভাইস সহায়তা চাইতে পারবেন।</p>
              </div>
            </section>

            <section id="faq">
              <h2 className="mb-2 text-[1.625rem] font-bold leading-[1.3] sm:text-[2.125rem]">সাধারণ প্রশ্ন</h2>
              {faq.map(([q, a], i) => (
                <details key={q} name="faq" open={i === 0} className="group border-b border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold sm:text-base [&::-webkit-details-marker]:hidden">
                    {q}
                    <Plus aria-hidden className="size-5 shrink-0 transition-transform group-open:rotate-45" />
                  </summary>
                  <p className="-mt-1.5 pb-4 pr-9 text-ink-2">{a}</p>
                </details>
              ))}
            </section>
          </div>
        </div>

        <section id="register" className={`${WRAP} grid items-start gap-x-16 gap-y-8 py-14 sm:py-[84px] lg:grid-cols-[400px_minmax(0,1fr)]`}>
          <div>
            <h2 className={TITLE}>ভর্তি ফর্ম</h2>
            <p className="mt-1.5 text-ink-2 sm:text-base">২ মিনিট লাগবে। এরপর সরাসরি পেমেন্ট পেজে যাবেন।</p>
            <EnrollmentCountdown settings={settings} className="mt-2 text-sun-ink" />
            <ol className="mt-6 space-y-4 max-lg:hidden">
              {steps.map(([title, text], i) => (
                <li key={title} className="flex gap-4">
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sun-soft font-bold text-sun-ink">
                    {bn(i + 1)}
                  </span>
                  <div>
                    <p className="font-semibold sm:text-base">{title}</p>
                    <p className="text-ink-2">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <p className="mt-6 max-lg:hidden">
              প্রশ্ন আছে?{' '}
              <a href={FACEBOOK_MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-brand hover:underline">
                মেসেঞ্জারে কথা বলুন
              </a>
            </p>
          </div>
          <RegistrationForm courses={JSON.parse(JSON.stringify(courses))} settings={settings} />
        </section>
      </main>

      <footer className="bg-navy text-[#c6cee8]">
        <div className={`${WRAP} flex flex-col gap-7 pb-10 pt-9 lg:flex-row lg:items-center lg:justify-between`}>
          <div className="text-white">
            <Brand />
            <p className="mt-1.5 text-sm text-[#c6cee8]">দুনিয়া ও আখিরাতের ভারসাম্যপূর্ণ শিক্ষা</p>
          </div>
          <div className="flex flex-wrap gap-x-7 gap-y-3">
            <a href={FACEBOOK_MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 hover:text-white">
              <MessageCircle aria-hidden className="size-[18px]" /> মেসেঞ্জারে কথা বলুন
            </a>
            <a href={`mailto:${settings.supportEmail || DEFAULTS.supportEmail}`} className="flex items-center gap-2 hover:text-white">
              <Mail aria-hidden className="size-[18px]" /> {settings.supportEmail || DEFAULTS.supportEmail}
            </a>
          </div>
          <p className="text-sm">© {bn(new Date().getFullYear())} ফজর একাডেমি</p>
        </div>
        <div className={`${WRAP} pb-10 max-lg:pb-28`}>
          <a href="https://www.sslcommerz.com/" target="_blank" rel="noopener noreferrer" title="SSLCommerz" className="block rounded-xl bg-white p-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="https://securepay.sslcommerz.com/public/image/SSLCommerz-Pay-With-logo-All-Size-01.png" alt="SSLCommerz দিয়ে পেমেন্টের মাধ্যম" loading="lazy" className="mx-auto h-auto w-full max-w-[1000px]" />
          </a>
        </div>
      </footer>

      <MobileActionBar price={fee} regularPrice={regularPrice} closed={admission.closed} />
    </div>
  )
}
