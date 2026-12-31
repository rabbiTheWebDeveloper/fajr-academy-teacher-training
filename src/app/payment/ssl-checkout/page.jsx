'use client'

import { useEffect, useMemo, useState, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { AlertCircle, Lock } from 'lucide-react'
import FormField from '@/components/panel/FormField'
import Choice from '@/components/kit/Choice'
import PasswordField from '@/components/kit/PasswordField'
import { Btn, KV, Note, bn, taka } from '@/components/kit'
import { courseShort } from '@/lib/batch'

/**
 * Checkout for an EXISTING account (a signed-in trainee buying a course, or an account
 * created unpaid that must prove ownership with its password). New applicants register
 * on the home page form. The price shown comes from the course catalogue and the server
 * charges the course fee itself — nothing on this page can change the amount or mark a
 * payment as paid.
 */
function SSLCheckoutContent() {
  const searchParams = useSearchParams()
  const courseParam = searchParams.get('course') || ''
  const presetEmail = searchParams.get('email') || ''

  const [me, setMe] = useState(undefined) // undefined = loading, null = signed out
  const [courses, setCourses] = useState([])
  const [courseId, setCourseId] = useState(courseParam)
  const [identifier, setIdentifier] = useState(presetEmail)
  const [password, setPassword] = useState('')
  const [processing, setProcessing] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    let alive = true
    Promise.all([
      fetch('/api/auth/me').then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/courses').then((r) => r.json()).catch(() => ({ courses: [] })),
    ]).then(([meRes, courseRes]) => {
      if (!alive) return
      const user = meRes?.user || null
      const list = courseRes?.courses || []
      setMe(user)
      setCourses(list)
      if (!courseParam && list.length) {
        const own = list.find((c) => c.courseId === (/WOMEN/i.test(user?.track || '') ? 'TOT-WOMEN-014' : 'TOT-MEN'))
        setCourseId((own || list[0]).courseId)
      }
    })
    return () => {
      alive = false
    }
  }, [courseParam])

  const course = useMemo(() => courses.find((c) => c.courseId === courseId), [courses, courseId])

  const handlePay = async () => {
    setErrorMsg('')
    if (!course) return setErrorMsg('একটি কোর্স বেছে নিন।')
    if (!me && (!identifier.trim() || !password.trim())) {
      return setErrorMsg('আপনার অ্যাকাউন্টের ইমেইল বা মোবাইল নম্বর আর পাসওয়ার্ড দিন।')
    }

    setProcessing(true)
    try {
      const res = await fetch('/api/payment/sslcommerz/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(me ? { courseId } : { courseId, identifier: identifier.trim(), password: password.trim() }),
      })
      const data = await res.json()
      if (data.success && data.gatewayUrl) {
        window.location.href = data.gatewayUrl
        return
      }
      setErrorMsg(data.message || 'পেমেন্ট শুরু করা যায়নি। আবার চেষ্টা করুন।')
    } catch {
      setErrorMsg('সার্ভারের সাথে সংযোগ করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।')
    }
    setProcessing(false)
  }

  const oldFee = Number(course?.regularFee) || 0
  const saving = course ? oldFee - Number(course.fee) : 0

  return (
    <div className="min-h-screen bg-canvas text-ink antialiased">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-[60px] max-w-[1000px] items-center justify-between gap-4 px-4 sm:h-[76px] sm:px-5">
          <Link href="/" className="flex items-center gap-3 text-[1.0625rem] font-bold">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/fajr-logo.png" alt="" className="size-10 rounded-[10px] object-cover" />
            ফজর একাডেমি
          </Link>
          <Link href={me ? '/dashboard' : '/login'} className="font-semibold text-brand hover:underline">
            {me ? 'হোমে ফিরে যান' : 'লগইন'}
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1000px] px-4 py-7 sm:px-5 sm:py-11">
        <h1 className="mb-5 text-[1.625rem] font-bold leading-tight sm:mb-6 sm:text-[2rem]">কোর্স ফি পরিশোধ</h1>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            handlePay()
          }}
          className="grid grid-cols-1 items-start gap-5 md:grid-cols-[minmax(0,1fr)_340px] lg:gap-7"
        >
          <div className="k-card p-5 sm:p-7">
            <fieldset>
              <legend className="k-lab">কোন কোর্সের জন্য?</legend>
              {courses.length === 0 && <p className="k-sub">কোর্সের তালিকা আসছে…</p>}
              <div className="space-y-2.5">
                {courses.map((c) => (
                  <Choice
                    key={c.courseId}
                    name="course"
                    value={c.courseId}
                    checked={c.courseId === courseId}
                    onChange={setCourseId}
                    title={courseShort(c)}
                    sub={c.orientationDate ? `প্রথম ক্লাস ${bn(c.orientationDate)}` : ''}
                    right={taka(c.fee)}
                  />
                ))}
              </div>
            </fieldset>

            <div className="mt-6 border-t border-line-2 pt-5">
              <h2 className="k-h3">আপনার অ্যাকাউন্ট</h2>
              {me === undefined ? (
                <p className="k-sub">দেখা হচ্ছে…</p>
              ) : me ? (
                <p className="mt-0.5">
                  <b className="font-semibold">{me.fullName}</b> <span className="text-ink-2 wrap-anywhere">{me.email}</span>
                </p>
              ) : (
                <>
                  <p className="k-sub">পেমেন্ট এই অ্যাকাউন্টে যুক্ত হবে</p>
                  <div className="mt-3.5 space-y-3.5">
                    <FormField label="ইমেইল বা মোবাইল নম্বর" autoComplete="username" autoCapitalize="none" spellCheck={false} value={identifier} onChange={setIdentifier} placeholder="017XXXXXXXX" />
                    <PasswordField label="পাসওয়ার্ড" autoComplete="current-password" value={password} onChange={setPassword} />
                  </div>
                  <p className="mt-3.5 text-sm">
                    নতুন হলে{' '}
                    <Link href="/#register" className="font-semibold text-brand hover:underline">
                      আগে ভর্তি ফর্ম পূরণ করুন
                    </Link>
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="k-card p-5 sm:p-7">
            <h2 className="k-h2">মোট</h2>
            <div className="mb-3 mt-1 text-[2.625rem] font-bold leading-[1.2]">{course ? taka(course.fee) : '–'}</div>
            {course && (
              <>
                <KV k="কোর্স">{courseShort(course)}</KV>
                {saving > 0 && <KV k="আগের ফি">{taka(oldFee)}</KV>}
                {saving > 0 && <KV k="ছাড়">{taka(saving)}</KV>}
              </>
            )}
            {errorMsg && (
              <Note tone="r" icon={AlertCircle} role="alert" className="mt-4">
                {errorMsg}
              </Note>
            )}
            <Btn v="gold" size="lg" type="submit" disabled={processing || me === undefined || !course} className="mt-5 w-full">
              {processing ? 'পেমেন্ট পেজ খুলছে…' : course ? `${taka(course.fee)} পরিশোধ করুন` : 'পরিশোধ করুন'}
            </Btn>
            <p className="k-hint mt-3 flex gap-2">
              <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />
              SSLCommerz-এর নিরাপদ পেজে বিকাশ, নগদ, রকেট বা কার্ড বেছে নেবেন। যাচাই হলেই কোর্স চালু হবে।
            </p>
          </div>
        </form>
      </main>
    </div>
  )
}

export default function SSLCheckoutPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-canvas" />}>
      <SSLCheckoutContent />
    </Suspense>
  )
}
