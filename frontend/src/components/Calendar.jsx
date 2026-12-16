/*
  Range calendar used by the booking page and the owner area.

  Props (all but today/value/onChange are optional)
    today           Date: "today" at the farmhouse (from /api/config)
    lastCheckIn     Date: last allowed first night (null = no limit)
    maxNights       number: longest stay (null = no limit)
    maxMonthsAhead  number: how many months after today's month can be shown
    statusMap       { 'yyyy-MM-dd': 'pending' | 'booked' } for taken nights
    value           { start: Date | null, end: Date | null }
    onChange        (range) => void
    onReject        (message) => void, called when a pick is not allowed
    loading         boolean: availability is refreshing

  Keyboard (ARIA grid, one tab stop): arrows move by day and week, Home/End go to
  the start/end of the week, PageUp/PageDown change month (with Shift: year),
  Enter/Space select.
*/
import {
  addDays,
  addMonths,
  addYears,
  differenceInCalendarDays,
  differenceInCalendarMonths,
  endOfMonth,
  endOfWeek,
  getDay,
  getDaysInMonth,
  isSameDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns'
import { motion, useAnimationControls } from 'framer-motion'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { fromIso, iso, nightsBetween } from '../lib/dates'
import { COMMON, useDates, useT } from '../lib/i18n'
import { cx } from './ui'

const STRINGS = {
  en: {
    ...COMMON.en,
    weekday_short: 'EEEEEE',
    months_joiner: ' and ',
    prev: 'Previous month',
    next: 'Next month',
    day_label: '{date}, {state}',
    day_label_today: '{date}, today, {state}',
    st_checkin: 'expected arrival',
    st_checkin_pick: 'expected arrival, now choose your departure day',
    st_checkout: 'expected departure',
    st_checkout_avail: 'available for departure, {nights}',
    st_in_stay: 'part of your stay',
    st_pending: 'requested, awaiting approval',
    st_booked: 'booked',
    st_available: 'available',
    st_past: 'unavailable, in the past',
    st_not_open: 'not open for booking yet',
    st_not_for_stay: 'not available for this stay',
    rj_max: 'A stay can be at most {nights}. Pick an earlier departure day.',
    rj_max_set: 'A stay can be at most {nights}. Pick an earlier departure day, or clear the dates to plan a different stay.',
    rj_taken: 'Your stay would include a night that is already taken. Pick an earlier departure day.',
    rj_past: 'That day has already passed.',
    rj_pending: 'That night has been requested by someone else and is awaiting approval.',
    rj_booked: 'That night is already booked.',
    rj_window: 'Bookings open {days} days ahead. Please pick an earlier date.',
    lg_key: 'Calendar key',
    lg_available: 'Available',
    lg_selected: 'Selected',
    lg_yours: 'Your dates',
    lg_pending: 'Requested, awaiting approval',
    lg_blocked: 'Booked or blocked',
    lg_booked: 'Booked',
    lg_today: 'Today',
  },
  hi: {
    ...COMMON.hi,
    weekday_short: 'EEE',
    months_joiner: ' और ',
    prev: 'पिछला महीना',
    next: 'अगला महीना',
    day_label: '{date}, {state}',
    day_label_today: '{date}, आज, {state}',
    st_checkin: 'अनुमानित आगमन',
    st_checkin_pick: 'अनुमानित आगमन, अब प्रस्थान का दिन चुनें',
    st_checkout: 'अनुमानित प्रस्थान',
    st_checkout_avail: 'प्रस्थान के लिए खाली, {nights}',
    st_in_stay: 'आपके ठहरने का हिस्सा',
    st_pending: 'अनुरोध हुआ है, मंज़ूरी का इंतज़ार',
    st_booked: 'बुक है',
    st_available: 'खाली है',
    st_past: 'उपलब्ध नहीं, दिन बीत चुका है',
    st_not_open: 'इसकी बुकिंग अभी खुली नहीं है',
    st_not_for_stay: 'इस ठहराव के लिए उपलब्ध नहीं',
    rj_max: 'एक बार में ज़्यादा से ज़्यादा {nights} रुक सकते हैं। प्रस्थान का पहले वाला दिन चुनें।',
    rj_max_set: 'एक बार में ज़्यादा से ज़्यादा {nights} रुक सकते हैं। प्रस्थान का पहले वाला दिन चुनें, या दूसरी तारीख़ों के लिए तारीख़ें हटाएँ।',
    rj_taken: 'इन तारीख़ों में एक रात पहले से बुक है। प्रस्थान का पहले वाला दिन चुनें।',
    rj_past: 'वह दिन बीत चुका है।',
    rj_pending: 'उस रात के लिए किसी और ने अनुरोध किया है, जो मंज़ूरी का इंतज़ार कर रहा है।',
    rj_booked: 'वह रात पहले से बुक है।',
    rj_window: 'बुकिंग {days} दिन पहले से खुलती है। कृपया कोई पहले की तारीख़ चुनें।',
    lg_key: 'कैलेंडर के रंगों का मतलब',
    lg_available: 'खाली',
    lg_selected: 'चुनी हुई',
    lg_yours: 'आपकी तारीख़ें',
    lg_pending: 'अनुरोध हुआ, मंज़ूरी का इंतज़ार',
    lg_blocked: 'बुक या बंद',
    lg_booked: 'बुक',
    lg_today: 'आज',
  },
  gu: {
    ...COMMON.gu,
    weekday_short: 'EEE',
    months_joiner: ' અને ',
    prev: 'પાછલો મહિનો',
    next: 'આગલો મહિનો',
    day_label: '{date}, {state}',
    day_label_today: '{date}, આજે, {state}',
    st_checkin: 'અપેક્ષિત આગમન',
    st_checkin_pick: 'અપેક્ષિત આગમન, હવે પ્રસ્થાનનો દિવસ પસંદ કરો',
    st_checkout: 'અપેક્ષિત પ્રસ્થાન',
    st_checkout_avail: 'પ્રસ્થાન માટે ખાલી, {nights}',
    st_in_stay: 'તમારા રોકાણનો ભાગ',
    st_pending: 'વિનંતી થઈ છે, મંજૂરીની રાહ',
    st_booked: 'બુક છે',
    st_available: 'ખાલી છે',
    st_past: 'ઉપલબ્ધ નથી, દિવસ વીતી ગયો છે',
    st_not_open: 'આનું બુકિંગ હજી ખુલ્યું નથી',
    st_not_for_stay: 'આ રોકાણ માટે ઉપલબ્ધ નથી',
    rj_max: 'એક વખતમાં વધુમાં વધુ {nights} રોકાઈ શકાય. પ્રસ્થાનનો વહેલો દિવસ પસંદ કરો.',
    rj_max_set: 'એક વખતમાં વધુમાં વધુ {nights} રોકાઈ શકાય. પ્રસ્થાનનો વહેલો દિવસ પસંદ કરો, અથવા બીજી તારીખો માટે તારીખો હટાવો.',
    rj_taken: 'આ તારીખોમાં એક રાત પહેલેથી બુક છે. પ્રસ્થાનનો વહેલો દિવસ પસંદ કરો.',
    rj_past: 'એ દિવસ વીતી ગયો છે.',
    rj_pending: 'એ રાત માટે બીજા કોઈએ વિનંતી કરી છે અને તે મંજૂરીની રાહ જુએ છે.',
    rj_booked: 'એ રાત પહેલેથી બુક છે.',
    rj_window: 'બુકિંગ {days} દિવસ અગાઉથી ખુલે છે. કૃપા કરીને વહેલી તારીખ પસંદ કરો.',
    lg_key: 'કૅલેન્ડરના રંગોનો અર્થ',
    lg_available: 'ખાલી',
    lg_selected: 'પસંદ કરેલી',
    lg_yours: 'તમારી તારીખો',
    lg_pending: 'વિનંતી થઈ, મંજૂરીની રાહ',
    lg_blocked: 'બુક અથવા બંધ',
    lg_booked: 'બુક',
    lg_today: 'આજે',
  },
}

const WEEK = [0, 1, 2, 3, 4, 5, 6]

/** Width in px the calendar needs to show two months side by side (35rem; CalendarSkeleton uses the same). */
export const TWO_MONTH_MIN_WIDTH = 560

/** One month on narrow containers, two when there is room. Measured on the calendar itself, not the window. */
function useMonthsShown(ref) {
  const [count, setCount] = useState(1)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const measure = () => setCount(el.getBoundingClientRect().width >= TWO_MONTH_MIN_WIDTH ? 2 : 1)
    measure()
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return count
}

const clampDate = (d, min, max) => (d < min ? min : d > max ? max : d)

const NAV_BUTTON =
  'pointer-events-auto grid h-10 w-10 place-items-center rounded-lg bg-surface text-ink-muted shadow-xs ring-1 ring-inset ring-line-strong transition-colors duration-150 hover:bg-sand-50 hover:text-ink [&_svg]:h-4 [&_svg]:w-4 aria-disabled:cursor-not-allowed aria-disabled:text-sand-400 aria-disabled:shadow-none aria-disabled:ring-line aria-disabled:hover:bg-surface aria-disabled:hover:text-sand-400'

function NavButton({ label, icon: Icon, disabled, onClick }) {
  // aria-disabled (not disabled) keeps keyboard focus on the button at the first and last month.
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      className={NAV_BUTTON}
    >
      <Icon aria-hidden />
    </button>
  )
}

export default function Calendar({
  today,
  lastCheckIn = null,
  maxNights = null,
  maxMonthsAhead = 4,
  statusMap = {},
  value,
  onChange,
  onReject,
  loading = false,
  focusRequest = null,
  className,
}) {
  const t = useT(STRINGS)
  const { fmt } = useDates()
  const rootRef = useRef(null)
  const monthsShown = useMonthsShown(rootRef)
  const start = value?.start || null
  const end = value?.end || null
  const todayKey = iso(today)
  const baseMonth = useMemo(() => startOfMonth(fromIso(todayKey)), [todayKey])
  const maxDate = useMemo(() => endOfMonth(addMonths(baseMonth, maxMonthsAhead)), [baseMonth, maxMonthsAhead])
  const maxOffset = Math.max(0, maxMonthsAhead - monthsShown + 1)
  const monthIndex = (d) => differenceInCalendarMonths(d, baseMonth)

  const [rawOffset, setOffset] = useState(() => (start ? Math.max(0, monthIndex(start)) : 0))
  const offset = Math.min(rawOffset, maxOffset)
  const [dir, setDir] = useState(1)
  const [hover, setHover] = useState(null)
  const [focusDate, setFocusDate] = useState(() => start || today)
  const focusPending = useRef(null) // the day (yyyy-mm-dd) to focus after the next render
  const navigated = useRef(false)
  const dayRefs = useRef(new Map())
  const shake = useAnimationControls()
  const idBase = useId()

  const months = useMemo(
    () => Array.from({ length: monthsShown }, (_, i) => addMonths(baseMonth, offset + i)),
    [baseMonth, offset, monthsShown],
  )
  const firstVisible = months[0]
  const lastVisible = endOfMonth(months[months.length - 1])
  const isVisible = (d) => !!d && d >= firstVisible && d <= lastVisible

  const setView = (next) => {
    const o = Math.min(maxOffset, Math.max(0, next))
    if (o === offset) return
    navigated.current = true
    setDir(o > offset ? 1 : -1)
    setOffset(o)
  }

  // When a selection arrives from elsewhere (a link, a quick pick), bring it into view.
  const startKey = start ? iso(start) : null
  useEffect(() => {
    if (!start) return
    setFocusDate(start)
    const m = monthIndex(start)
    if (m < offset || m > offset + monthsShown - 1) setView(m)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startKey])

  // Latest allowed departure day for the picked arrival: the stay limit or the first taken night.
  const departLimit = useMemo(() => {
    if (!start) return null
    const limit = maxNights ? addDays(start, maxNights) : addDays(maxDate, 1)
    for (let n = start; n < limit; n = addDays(n, 1)) {
      if (statusMap[iso(n)]) return n
    }
    return limit
  }, [start, maxNights, maxDate, statusMap])
  // Set only while the departure day is still to be picked.
  const checkoutLimit = end ? null : departLimit

  const windowDays = lastCheckIn ? differenceInCalendarDays(lastCheckIn, today) : null

  const info = (d) => {
    const key = iso(d)
    const status = statusMap[key]
    const past = d < today
    const outOfWindow = lastCheckIn ? d > lastCheckIn : false
    const canStart = !past && !outOfWindow && !status
    const canEnd = !!departLimit && d > start && d <= departLimit
    return { key, status, past, outOfWindow, canStart, canEnd }
  }

  const reject = (message) => {
    shake.start({ x: [0, -6, 5, -3, 0], transition: { duration: 0.32, ease: 'easeInOut' } })
    onReject?.(message)
  }

  const select = (d) => {
    setFocusDate(d)
    const i = info(d)
    // A day after the arrival day always sets (or changes) the departure day; it never moves the arrival.
    if (start && d > start) {
      if (i.canEnd) return onChange({ start, end: d })
      if (maxNights && nightsBetween(start, d) > maxNights) {
        return reject(t(end ? 'rj_max_set' : 'rj_max', { nights: t('nights', { n: maxNights }) }))
      }
      return reject(t('rj_taken'))
    }
    // The arrival day itself, with both days picked: keep it and pick the departure again.
    if (start && end && isSameDay(d, start)) return onChange({ start, end: null })
    if (i.canStart) return onChange({ start: d, end: null })
    if (i.past) return reject(t('rj_past'))
    if (i.status === 'pending') return reject(t('rj_pending'))
    if (i.status === 'booked') return reject(t('rj_booked'))
    if (i.outOfWindow) return reject(t('rj_window', { days: windowDays }))
    return undefined
  }

  const onGridKeyDown = (e) => {
    const key = e.target?.dataset?.date
    if (!key) return
    const cur = fromIso(key)
    let next
    switch (e.key) {
      case 'ArrowLeft':
        next = addDays(cur, -1)
        break
      case 'ArrowRight':
        next = addDays(cur, 1)
        break
      case 'ArrowUp':
        next = addDays(cur, -7)
        break
      case 'ArrowDown':
        next = addDays(cur, 7)
        break
      case 'Home':
        next = startOfWeek(cur)
        break
      case 'End':
        next = endOfWeek(cur)
        break
      case 'PageUp':
        next = e.shiftKey ? addYears(cur, -1) : addMonths(cur, -1)
        break
      case 'PageDown':
        next = e.shiftKey ? addYears(cur, 1) : addMonths(cur, 1)
        break
      default:
        return
    }
    e.preventDefault()
    next = clampDate(next, baseMonth, maxDate)
    const m = monthIndex(next)
    if (m < offset) setView(m)
    else if (m > offset + monthsShown - 1) setView(m - monthsShown + 1)
    setFocusDate(next)
    focusPending.current = iso(next)
  }

  // Another part of the page asked to show a day (the arrival and departure boxes): bring its month
  // into view and focus it without moving the page, which is already scrolling here.
  const quietFocus = useRef(false)
  useEffect(() => {
    if (!focusRequest?.date) return
    const d = clampDate(focusRequest.date, today, maxDate)
    const m = monthIndex(d)
    if (m < offset || m > offset + monthsShown - 1) setView(m)
    setFocusDate(d)
    focusPending.current = iso(d)
    quietFocus.current = true
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusRequest?.n])

  // Move DOM focus after a keyboard move has rendered (the month may have changed).
  useEffect(() => {
    const key = focusPending.current
    if (!key) return
    const el = dayRefs.current.get(key)
    if (!el) return // the month holding it hasn't rendered yet; try after the next render
    focusPending.current = null
    const preventScroll = quietFocus.current
    quietFocus.current = false
    el.focus({ preventScroll })
  })

  // Exactly one day is reachable with Tab.
  const tabbable = isVisible(focusDate) ? focusDate : isVisible(start) ? start : isVisible(today) ? today : firstVisible
  const tabbableKey = iso(tabbable)

  const previewEnd = hover && checkoutLimit && hover > start && hover <= checkoutLimit ? hover : null
  const rangeEnd = end || previewEnd

  const checkoutState = (d) => t('st_checkout_avail', { nights: t('nights', { n: nightsBetween(start, d) }) })

  const renderDay = (d) => {
    const i = info(d)
    const isStart = !!start && isSameDay(d, start)
    const isEnd = !!end && isSameDay(d, end)
    const isPreview = !end && !!previewEnd && isSameDay(d, previewEnd)
    const inBand = !!start && !!rangeEnd && d > start && d < rangeEnd
    const isToday = i.key === todayKey
    const selected = isStart || isEnd || (inBand && !!end)
    const picking = !!checkoutLimit && d > start
    const actionable = i.canStart || i.canEnd

    let band = null
    if (inBand) band = 'inset-x-0'
    else if (isStart && rangeEnd) band = 'left-1/2 right-0'
    else if (isEnd || isPreview) band = 'left-0 right-1/2'

    let tone
    let state
    if (isStart || isEnd) {
      tone = 'bg-forest-700 font-semibold text-white shadow-xs hover:bg-forest-800'
      state = t(isStart ? (end ? 'st_checkin' : 'st_checkin_pick') : 'st_checkout')
    } else if (isPreview) {
      tone = 'bg-surface font-semibold text-forest-800 ring-2 ring-inset ring-forest-600'
      state = checkoutState(d)
    } else if (inBand) {
      tone = 'font-bold text-forest-700 hover:bg-forest-200'
      state = end ? t('st_in_stay') : checkoutState(d)
    } else if (i.canEnd) {
      tone = 'bg-olive-100 font-bold text-olive-800 ring-1 ring-inset ring-forest-700 hover:ring-2'
      state = checkoutState(d)
    } else if (i.status === 'pending') {
      tone = 'stripes-pending bg-marigold-100 font-medium text-marigold-800'
      state = t('st_pending')
    } else if (i.status === 'booked') {
      tone = 'bg-[#efe5df] text-[#6c4238] line-through decoration-[#6c4238]/50'
      state = t('st_booked')
    } else if (i.canStart && !picking) {
      tone = 'bg-olive-100 font-bold text-olive-800 hover:ring-2 hover:ring-inset hover:ring-forest-700'
      state = t('st_available')
    } else {
      tone = 'text-ink-subtle'
      state = t(i.past ? 'st_past' : i.outOfWindow ? 'st_not_open' : 'st_not_for_stay')
    }

    const dot = isStart || isEnd ? 'bg-white' : i.status === 'pending' && !i.canEnd ? 'bg-marigold-700' : 'bg-forest-600'

    return (
      <div
        key={i.key}
        role="gridcell"
        aria-selected={selected}
        className="relative flex h-11 p-0.5 sm:h-12"
        onMouseEnter={() => setHover(d)}
      >
        {band && (
          <span
            key={end ? `${iso(start)}-${iso(end)}` : 'preview'}
            aria-hidden
            className={cx('absolute inset-y-0.5 bg-[#f4ded0]', band, end && 'band-sweep')}
            style={end ? { animationDelay: `${Math.max(0, nightsBetween(start, d)) * 90 + (isStart ? 0 : 45)}ms` } : undefined}
          />
        )}
        <button
          ref={(el) => {
            if (el) dayRefs.current.set(i.key, el)
            else dayRefs.current.delete(i.key)
          }}
          type="button"
          data-date={i.key}
          tabIndex={i.key === tabbableKey ? 0 : -1}
          aria-label={t(isToday ? 'day_label_today' : 'day_label', { date: fmt(d, 'EEEE d MMMM'), state })}
          aria-disabled={actionable ? undefined : true}
          aria-current={isToday ? 'date' : undefined}
          onClick={() => select(d)}
          onFocus={() => setHover(d)}
          className={cx(
            'relative z-10 flex h-full w-full items-center justify-center rounded-lg text-sm tabular-nums transition-colors duration-150 focus-visible:z-20',
            actionable ? 'cursor-pointer' : 'cursor-not-allowed',
            (isStart || isEnd) && 'day-pop',
            tone,
          )}
        >
          {fmt(d, 'd')}
          {isToday && <span aria-hidden className={cx('absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full', dot)} />}
        </button>
      </div>
    )
  }

  return (
    <div ref={rootRef} className={cx('relative select-none', className)} aria-busy={loading || undefined}>
      <p className="sr-only" aria-live="polite">
        {months.map((m) => fmt(m, 'MMMM yyyy')).join(t('months_joiner'))}
      </p>

      {/* Month navigation sits over the month titles. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex h-10 items-center justify-between">
        <NavButton label={t('prev')} icon={ChevronLeft} disabled={offset === 0} onClick={() => setView(offset - 1)} />
        <NavButton label={t('next')} icon={ChevronRight} disabled={offset >= maxOffset} onClick={() => setView(offset + 1)} />
      </div>

      <motion.div animate={shake} className={cx('transition-opacity duration-200', loading && 'opacity-60')}>
        <motion.div
          key={offset}
          initial={navigated.current ? { opacity: 0, x: dir * 10 } : false}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
          className={cx('grid gap-x-8 gap-y-6', monthsShown === 2 && 'grid-cols-2')}
          onMouseLeave={() => setHover(null)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) setHover(null)
          }}
          onKeyDown={onGridKeyDown}
        >
          {months.map((m, idx) => (
            <Month key={iso(m)} month={m} titleId={`${idBase}-m${idx}`} renderDay={renderDay} />
          ))}
        </motion.div>
      </motion.div>
    </div>
  )
}

function Month({ month, titleId, renderDay }) {
  const t = useT(STRINGS)
  const { fmt } = useDates()
  const first = startOfMonth(month)
  const lead = getDay(first)
  const count = getDaysInMonth(month)
  const cells = Array.from({ length: 42 }, (_, i) => {
    const n = i - lead
    return n >= 0 && n < count ? addDays(first, n) : null
  })
  const weeks = Array.from({ length: 6 }, (_, w) => cells.slice(w * 7, w * 7 + 7))

  return (
    <div className="min-w-0">
      <p id={titleId} className="flex h-10 items-center justify-center text-[15px] font-semibold text-ink">
        {fmt(month, 'MMMM')}
        <span className="ml-1.5 font-normal text-ink-subtle">{fmt(month, 'yyyy')}</span>
      </p>
      <div role="grid" aria-labelledby={titleId} className="mt-3">
        <div role="row" className="grid grid-cols-7">
          {WEEK.map((i) => {
            const day = addDays(startOfWeek(first), i)
            const long = fmt(day, 'EEEE')
            return (
              <div key={i} role="columnheader" aria-label={long} className="flex h-8 items-center justify-center text-xs font-medium text-ink-subtle">
                <span aria-hidden className="truncate">{fmt(day, t('weekday_short'))}</span>
              </div>
            )
          })}
        </div>
        {weeks.map((week, w) =>
          week.some(Boolean) ? (
            <div key={w} role="row" className="grid grid-cols-7">
              {week.map((d, i) => (d ? renderDay(d) : <div key={`pad-${i}`} role="gridcell" className="h-11 sm:h-12" />))}
            </div>
          ) : (
            // Keep every month six rows tall so the card does not jump between months.
            <div key={w} aria-hidden className="h-11 sm:h-12" />
          ),
        )}
      </div>
    </div>
  )
}

/** Colour key for the calendar. `admin` relabels for the owner area. */
export function Legend({ admin = false, className }) {
  const t = useT(STRINGS)
  const items = [
    [t('lg_available'), 'bg-olive-100 ring-1 ring-inset ring-olive-300'],
    [t(admin ? 'lg_selected' : 'lg_yours'), 'bg-forest-700'],
    [t('lg_pending'), 'stripes-pending bg-marigold-100 ring-1 ring-inset ring-marigold-300'],
    [t(admin ? 'lg_blocked' : 'lg_booked'), 'bg-[#efe5df] ring-1 ring-inset ring-[#d7bcac]'],
  ]
  return (
    <ul aria-label={t('lg_key')} className={cx('flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-ink-muted', className)}>
      {items.map(([label, swatch]) => (
        <li key={label} className="inline-flex items-center gap-2">
          <span aria-hidden className={cx('h-3.5 w-3.5 shrink-0 rounded', swatch)} />
          {label}
        </li>
      ))}
      <li className="inline-flex items-center gap-2">
        <span aria-hidden className="grid h-3.5 w-3.5 place-items-center">
          <span className="h-1 w-1 rounded-full bg-forest-600" />
        </span>
        {t('lg_today')}
      </li>
    </ul>
  )
}
