/*
  Booking rules used by the home page. They mirror backend/app/rules.py plus the
  availability check, so the UI can explain a problem before the server has to.

  checkInProblem / stayProblem return a problem object ({ code, date?, days?, n? }) or null;
  useRuleText() turns one into a sentence in the current language.
*/
import { addDays, differenceInCalendarDays, getDay, isValid, parseISO } from 'date-fns'
import { useCallback, useMemo } from 'react'
import { eachNight, iso } from '../../lib/dates'
import { useDates, useT } from '../../lib/i18n'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Strict yyyy-MM-dd to a local date, or null. Rejects impossible dates such as 2027-02-30. */
export function parseIsoDate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return null
  const d = parseISO(value)
  return isValid(d) && iso(d) === value ? d : null
}

const STRINGS = {
  en: {
    past: '{date} has already passed.',
    too_far: 'Bookings open {days} days ahead, so {date} can’t be requested yet.',
    booked: 'The night of {date} is already booked.',
    pending: 'The night of {date} has been requested by someone else.',
    order: 'The departure day has to be after the arrival day.',
    max: ({ n }) => `A stay can be at most ${n === 1 ? '1 night' : `${n} nights`}.`,
  },
  hi: {
    past: '{date} बीत चुका है।',
    too_far: 'बुकिंग {days} दिन पहले से खुलती है, इसलिए {date} के लिए अभी अनुरोध नहीं किया जा सकता।',
    booked: '{date} की रात पहले से बुक है।',
    pending: '{date} की रात के लिए किसी और ने अनुरोध किया है।',
    order: 'प्रस्थान की तारीख़ आगमन के बाद होनी चाहिए।',
    max: ({ n }) => `एक बार में ज़्यादा से ज़्यादा ${n} रात रुक सकते हैं।`,
  },
  gu: {
    past: '{date} વીતી ગયો છે.',
    too_far: 'બુકિંગ {days} દિવસ અગાઉથી ખુલે છે, એટલે {date} માટે હજી વિનંતી કરી શકાતી નથી.',
    booked: '{date} ની રાત પહેલેથી બુક છે.',
    pending: '{date} ની રાત માટે બીજા કોઈએ વિનંતી કરી છે.',
    order: 'પ્રસ્થાન આગમન પછી હોવું જોઈએ.',
    max: ({ n }) => `એક વખતમાં વધુમાં વધુ ${n} રાત રોકાઈ શકાય.`,
  },
}

/**
 * Locale-aware labels and problem sentences:
 *   shortDate(d)     "Sat 19 Dec"
 *   rangeLabel(a, b) "Sat 19 Dec → Mon 21 Dec"
 *   problemText(p)   sentence for a problem object from checkInProblem / stayProblem
 */
export function useRuleText() {
  const t = useT(STRINGS)
  const { fmt } = useDates()
  const shortDate = useCallback((d) => fmt(d, 'EEE d MMM'), [fmt])
  const problemText = useCallback(
    (p) => (p ? t(p.code, { date: p.date ? shortDate(p.date) : '', days: p.days, n: p.n }) : ''),
    [t, shortDate],
  )
  return useMemo(
    () => ({ shortDate, rangeLabel: (start, end) => `${shortDate(start)} → ${shortDate(end)}`, problemText }),
    [shortDate, problemText],
  )
}

/** Can this night be the first night of a stay? Returns a problem object when it can't, else null. */
export function checkInProblem({ start, today, advanceDays, statusMap }) {
  if (start < today) return { code: 'past', date: start }
  if (differenceInCalendarDays(start, today) > advanceDays) return { code: 'too_far', date: start, days: advanceDays }
  const status = statusMap[iso(start)]
  if (status === 'booked') return { code: 'booked', date: start }
  if (status === 'pending') return { code: 'pending', date: start }
  return null
}

/** Why a guest stay can't be requested (a problem object), or null when it can. */
export function stayProblem({ start, end, today, advanceDays, maxNights, statusMap }) {
  const nights = differenceInCalendarDays(end, start)
  if (nights < 1) return { code: 'order' }
  const startProblem = checkInProblem({ start, today, advanceDays, statusMap })
  if (startProblem) return startProblem
  if (nights > maxNights) return { code: 'max', n: maxNights }
  for (const n of eachNight(start, end)) {
    const status = statusMap[iso(n)]
    if (status === 'booked') return { code: 'booked', date: n }
    if (status === 'pending') return { code: 'pending', date: n }
  }
  return null
}

/**
 * The next free weekends inside the booking window: Friday to Sunday,
 * or Saturday to Sunday when only one night is allowed.
 */
export function freeWeekends({ today, advanceDays, maxNights, statusMap, limit = 3 }) {
  const nights = Math.min(2, maxNights)
  if (nights < 1) return []
  const firstNight = nights === 2 ? 5 : 6
  const out = []
  let d = addDays(today, (firstNight - getDay(today) + 7) % 7)
  while (out.length < limit && differenceInCalendarDays(d, today) <= advanceDays) {
    const end = addDays(d, nights)
    if (!stayProblem({ start: d, end, today, advanceDays, maxNights, statusMap })) out.push({ start: d, end })
    d = addDays(d, 7)
  }
  return out
}
