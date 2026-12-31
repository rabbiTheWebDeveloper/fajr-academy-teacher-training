import { Suspense } from 'react'
import Link from 'next/link'
import { CalendarDays, MessageCircle, Users } from 'lucide-react'
import { CampaignSky } from '@/app/(marketing)/HeroSky'
import { Brand } from '@/app/(marketing)/MarketingNavbar'
import RegistrationForm from '@/app/(marketing)/RegistrationForm'
import { FACEBOOK_MESSENGER_URL } from '@/app/(marketing)/contact'
import { startDates } from '@/app/(marketing)/course-dates'
import EnrollmentCountdown from '@/app/(marketing)/EnrollmentCountdown'
import { bn } from '@/components/kit'
import { getMainPageData } from './get-main-data'

// Served from the cache and refreshed in the background every 5 minutes,
// so visitors never wait on MongoDB (admin changes appear within 5 minutes).
export const revalidate = 300

export const metadata = {
  title: 'প্রফেশনাল কুরআন টিচার ট্রেনিং (TOT) ২০২৬',
  description:
    'ঘরে বসেই প্রফেশনাল কুরআন টিচার হোন — ফজর একাডেমির ৪টি লাইভ সেশনের টিচার্স ট্রেনিং (TOT), অফিসিয়াল সার্টিফিকেট এবং মাসিক ১৫,০০০–২২,০০০ টাকা সম্মানীতে শিক্ষকতার সুযোগ। পুরুষ ও নারীদের আলাদা ব্যাচ।',
  alternates: { canonical: '/main' },
  openGraph: {
    title: 'প্রফেশনাল কুরআন টিচার ট্রেনিং (TOT) ২০২৬ — ফজর একাডেমি',
    description: 'ঘরে বসেই ৪টি লাইভ সেশনে প্রশিক্ষিত কুরআন টিচার হওয়ার সুযোগ। সার্টিফিকেট ও মাসিক ১৫,০০০–২২,০০০ টাকা সম্মানী।',
    url: '/main',
    images: [{ url: '/og-image.jpg', width: 1200, height: 1200, alt: 'ফজর একাডেমি কুরআন টিচার ট্রেনিং' }],
  },
}

export const viewport = {
  themeColor: '#0E1A44',
}

/** Landing page for ads: one screen, the admission form is already open on it. */
export default async function MainPage() {
  const { settings, courses, dates } = await getMainPageData()

  return (
    <div className="marketing-root text-ink antialiased">
      <CampaignSky>
        <header className="relative z-[1] mx-auto flex h-[68px] w-full max-w-[1200px] items-center justify-between gap-4 px-5 lg:h-[84px]">
          <Brand href="/" />
          <a href={FACEBOOK_MESSENGER_URL} target="_blank" rel="noopener noreferrer" className="flex min-h-11 items-center gap-2 font-semibold hover:underline">
            <MessageCircle aria-hidden className="size-[18px]" />
            <span className="sm:hidden">প্রশ্ন করুন</span>
            <span className="max-sm:hidden">মেসেঞ্জারে প্রশ্ন করুন</span>
          </a>
        </header>

        <main className="relative z-[1] mx-auto grid w-full max-w-[1200px] flex-1 content-start items-start gap-x-10 gap-y-7 px-5 pb-10 pt-4 lg:grid-cols-[minmax(0,1fr)_440px] lg:pt-10">
          <div>
            <h1 className="max-w-[570px] text-[2rem] font-bold leading-[1.25] sm:text-[2.75rem] xl:text-[3.25rem]">ঘরে বসেই প্রফেশনাল কুরআন টিচার হোন</h1>
            <p className="mt-3 max-w-[570px] text-base leading-[1.6] sm:text-[1.1875rem] sm:leading-[1.6]">
              ৪টি লাইভ সেশন, মূল্যায়ন সনদ, আর যোগ্যদের জন্য মাসে ১৫–২২ হাজার টাকা সম্মানীতে শিক্ষকতার সুযোগ।
            </p>
            <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2.5 font-semibold">
              <li className="flex items-center gap-2">
                <CalendarDays aria-hidden className="size-[19px]" /> প্রথম ক্লাস {startDates(dates)}
              </li>
              <li className="flex items-center gap-2">
                <Users aria-hidden className="size-[19px]" /> আলাদা নারী ও পুরুষ ব্যাচ
              </li>
            </ul>
            <EnrollmentCountdown settings={settings} className="mt-3" />
          </div>
          <Suspense fallback={<div className="k-card h-[560px]" />}>
            <RegistrationForm steps courses={courses} settings={settings} />
          </Suspense>
        </main>

        <footer className="relative z-[1] text-sm max-lg:bg-navy text-[#c6cee8]">
          <div className="mx-auto flex w-full max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-5 py-5">
            <span>© {bn(new Date().getFullYear())} ফজর একাডেমি</span>
            <span className="flex gap-6">
              <Link href="/" className="hover:text-white">
                কোর্স নিয়ে বিস্তারিত
              </Link>
              <Link href="/login" className="hover:text-white">
                লগইন
              </Link>
            </span>
          </div>
        </footer>
      </CampaignSky>
    </div>
  )
}
