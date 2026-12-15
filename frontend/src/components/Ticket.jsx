import { addDays, differenceInCalendarDays, isSameDay } from 'date-fns'
import { Moon } from 'lucide-react'
import { fromIso, iso, nice } from '../lib/dates'
import { COMMON, useDates, useT } from '../lib/i18n'
import { cx } from './ui'

const STRINGS = {
  en: { check_in: 'Check-in', check_out: 'Check-out', length: 'Length of stay', today: 'Today', tomorrow: 'Tomorrow', day_month: 'd MMM', nights: COMMON.en.nights },
  hi: { check_in: 'चेक-इन', check_out: 'चेक-आउट', length: 'ठहरने की अवधि', today: 'आज', tomorrow: 'कल', day_month: 'd MMMM', nights: COMMON.hi.nights },
  gu: { check_in: 'ચેક-ઇન', check_out: 'ચેક-આઉટ', length: 'રોકાણનો સમય', today: 'આજે', tomorrow: 'આવતીકાલે', day_month: 'd MMM', nights: COMMON.gu.nights },
}

const toDate = (d) => (typeof d === 'string' ? fromIso(d) : d)

/**
 * Check-in → check-out summary of a stay, shown on the "Request sent" page and on the
 * owner's review page. Sits on a white surface (the nights pill masks the line behind it).
 *
 * Props
 *   checkIn, checkOut   ISO date strings or Date objects
 *   nights              optional; worked out from the dates when missing
 *   today               optional ISO string or Date; turns the weekday into "Today" or "Tomorrow"
 */
export default function Ticket({ checkIn, checkOut, nights, today, className }) {
  const ci = toDate(checkIn)
  const co = toDate(checkOut)
  const n = nights ?? differenceInCalendarDays(co, ci)
  const t = today ? toDate(today) : null
  const tr = useT(STRINGS)

  return (
    <dl className={cx('grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 sm:gap-x-5', className)}>
      <DateBlock label={tr('check_in')} date={ci} today={t} />
      <div>
        <dt className="sr-only">{tr('length')}</dt>
        <dd className="relative flex items-center justify-center">
          <span aria-hidden className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-line-strong" />
          <span aria-hidden className="absolute left-0 top-1/2 h-1.5 w-1.5 -translate-y-1/2 rounded-full bg-sand-400" />
          <svg
            aria-hidden
            viewBox="0 0 8 10"
            className="absolute -right-px top-1/2 h-2.5 w-2 -translate-y-1/2 text-sand-400"
          >
            <path d="M1.5 1.25 6 5l-4.5 3.75" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <span className="relative inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-surface px-2.5 py-1 text-xs font-medium text-ink-muted ring-1 ring-inset ring-line-strong">
            <Moon aria-hidden className="h-3 w-3 text-ink-subtle" />
            {tr('nights', { n })}
          </span>
        </dd>
      </div>
      <DateBlock label={tr('check_out')} date={co} today={t} align="end" />
    </dl>
  )
}

function DateBlock({ label, date, today, align = 'start' }) {
  const tr = useT(STRINGS)
  const { fmt, niceLong } = useDates()
  const relative = !today ? null : isSameDay(date, today) ? tr('today') : isSameDay(date, addDays(today, 1)) ? tr('tomorrow') : null
  return (
    <div className={cx('min-w-0', align === 'end' && 'text-right')}>
      <dt className="text-xs font-medium text-ink-subtle">{label}</dt>
      <dd className="mt-1">
        <time dateTime={iso(date)} title={niceLong(date)} className="block">
          <span aria-hidden className="block text-2xl font-semibold tabular-nums tracking-tight text-ink sm:text-[28px] sm:leading-9">
            {fmt(date, tr('day_month'))}
          </span>
          <span aria-hidden className={cx('mt-0.5 block text-sm', relative ? 'font-medium text-ink' : 'text-ink-muted')}>
            {relative || fmt(date, 'EEEE')}
          </span>
          <span className="sr-only">
            {relative ? `${relative}, ` : ''}
            {niceLong(date)}
          </span>
        </time>
      </dd>
    </div>
  )
}

/** "Wed, 16 Dec → Thu, 17 Dec" */
export const stayLabel = (ci, co) => `${nice(ci)} → ${nice(co)}`
