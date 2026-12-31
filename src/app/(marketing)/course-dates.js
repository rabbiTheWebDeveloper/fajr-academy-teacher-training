import { parseSchedule } from '@/app/(tot)/_shared/schedule'
import { clockRange, longDate } from '@/lib/horizon'

/** Shown when a session has no date yet — never a guessed date. */
export const NO_DATE = 'তারিখ ঘোষণা হবে'

const bnDigits = (s) => String(s ?? '').replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[d])

/** "২০ সেপ্টেম্বর ২০২৬" → "২০ সেপ্টেম্বর"; any other text stays as the admin wrote it. */
export const shortDate = (text) => bnDigits(text).replace(/^([০-৯]+\s+\S+?),?\s+[০-৯]{4}$/, '$1')

/** Two batches, one line: "২০ ও ২১ সেপ্টেম্বর", or both dates in full when the months differ. */
export function startDates(texts) {
  const [a, b] = [...new Set(texts.map(shortDate))]
  if (!b) return a
  const [dayA, monthA] = a.split(' ')
  const [, monthB] = b.split(' ')
  return monthA && monthA === monthB && /^[০-৯]+$/.test(dayA) ? `${dayA} ও ${b}` : `${a} ও ${b}`
}

/** "রাত ৮:০০ টা – ৯:৩০ টা" → "রাত ৮:০০ – ৯:৩০" */
export const shortTime = (text) => bnDigits(text).replace(/\s*টা(?=\s|$|[–-])/g, '').trim()

/** Titles typed in capitals have a readable version in the subtitle. */
const shouting = (text) => /(?:\b[A-Z'’]{3,}\b\W+){2}/.test(text)

/** Sessions of one batch for the public course list, in order. */
export function publicSessions(modules = []) {
  return [...modules]
    .sort((a, b) => (a.moduleNo ?? 0) - (b.moduleNo ?? 0))
    .map((m, i) => {
      const dateText = m.liveDate || m.sessionDate || ''
      // Dates are typed by hand; when one can't be read it is shown as written.
      const when = parseSchedule(dateText, m.sessionTime)
      return {
        key: String(m._id || `${m.moduleNo ?? i}-${i}`),
        title: (shouting(m.title || '') && m.subtitle) || m.title || `সেশন ${bnDigits(i + 1)}`,
        text: m.description || (shouting(m.title || '') ? '' : m.subtitle) || '',
        topics: (m.topics || []).filter(Boolean).map(String),
        trainer: m.trainerName || '',
        date: when ? longDate(when.at) : bnDigits(dateText) || NO_DATE,
        time: when?.hasTime ? clockRange(when) : m.sessionTime || '',
        duration: m.duration || '',
      }
    })
}
