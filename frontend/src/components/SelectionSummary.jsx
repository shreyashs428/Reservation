/*
  Arrival / departure summary for a calendar selection.
  Used by the booking page and the owner area.

  Props
    start, end    Date | null
    onClear       () => void; when given, a "Clear dates" button appears once a day is picked
    startLabel    default "Expected arrival"
    endLabel      default "Expected departure"
    onPickStart   () => void; when given, the arrival box is a button (the booking page takes you to the calendar)
    onPickEnd     () => void; the same for the departure box
    nudge         true to point out that the arrival has to be picked first
*/
import { motion } from 'framer-motion'
import { Moon, X } from 'lucide-react'
import { nightsBetween } from '../lib/dates'
import { COMMON, useDates, useT } from '../lib/i18n'
import { Button, cx } from './ui'

const STRINGS = {
  en: {
    ...COMMON.en,
    check_in: 'Expected arrival',
    check_out: 'Expected departure',
    add_date: 'Add date',
    now_pick: 'Now choose the {label} day',
    none: 'No dates selected yet',
    clear: 'Clear dates',
    pick_on_calendar: '{label}: {value}. Choose on the calendar',
    checkin_first: 'Pick your arrival day on the calendar first',
  },
  hi: {
    ...COMMON.hi,
    check_in: 'अनुमानित आगमन',
    check_out: 'अनुमानित प्रस्थान',
    add_date: 'तारीख़ चुनें',
    now_pick: 'अब {label} का दिन चुनें',
    none: 'अभी कोई तारीख़ नहीं चुनी गई',
    clear: 'तारीख़ें हटाएँ',
    pick_on_calendar: '{label}: {value}। कैलेंडर पर चुनें',
    checkin_first: 'पहले कैलेंडर पर आगमन का दिन चुनें',
  },
  gu: {
    ...COMMON.gu,
    check_in: 'અપેક્ષિત આગમન',
    check_out: 'અપેક્ષિત પ્રસ્થાન',
    add_date: 'તારીખ પસંદ કરો',
    now_pick: 'હવે {label}નો દિવસ પસંદ કરો',
    none: 'હજી કોઈ તારીખ પસંદ કરી નથી',
    clear: 'તારીખો હટાવો',
    pick_on_calendar: '{label}: {value}. કૅલેન્ડર પર પસંદ કરો',
    checkin_first: 'પહેલાં કૅલેન્ડર પર આગમનનો દિવસ પસંદ કરો',
  },
}

function Tile({ label, date, active, side, onPick }) {
  const t = useT(STRINGS)
  const { fmt } = useDates()
  const value = date ? fmt(date, 'EEEE d MMMM') : t('add_date')
  return (
    <div
      className={cx(
        'group relative min-w-0 px-4 py-3',
        side === 'right' && 'border-l border-line',
        onPick && 'transition-colors duration-150 hover:bg-[#f7efe6]',
        onPick && (side === 'left' ? 'rounded-l-xl' : 'rounded-r-xl'),
      )}
    >
      {onPick && (
        <button
          type="button"
          onClick={onPick}
          aria-label={t('pick_on_calendar', { label, value })}
          className={cx(
            'absolute inset-0 z-10 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest-700',
            side === 'left' ? 'rounded-l-xl' : 'rounded-r-xl',
          )}
        />
      )}
      {active && (
        <span
          aria-hidden
          className={cx(
            'pointer-events-none absolute -inset-px rounded-xl ring-2 ring-forest-600',
            side === 'left' ? 'rounded-r-none' : 'rounded-l-none',
          )}
        />
      )}
      <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-subtle">{label}</dt>
      <motion.dd
        key={date ? date.getTime() : 'empty'}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.15 }}
        className={cx('mt-1 truncate text-[15px] leading-6', date ? 'font-semibold text-ink' : 'text-ink-subtle')}
      >
        {date ? fmt(date, 'EEE, d MMM') : t('add_date')}
      </motion.dd>
    </div>
  )
}

export default function SelectionSummary({
  start,
  end,
  onClear,
  onPickStart,
  onPickEnd,
  nudge = false,
  startLabel: startProp,
  endLabel: endProp,
  className,
}) {
  const t = useT(STRINGS)
  const startLabel = startProp || t('check_in')
  const endLabel = endProp || t('check_out')
  const nights = start && end ? nightsBetween(start, end) : 0
  const active = !start ? 'start' : !end ? 'end' : null

  return (
    <div className={className}>
      <dl className="relative grid grid-cols-2 rounded-xl border border-line-strong bg-surface shadow-xs">
        <Tile label={startLabel} date={start} active={active === 'start'} side="left" onPick={onPickStart} />
        <Tile label={endLabel} date={end} active={active === 'end'} side="right" onPick={onPickEnd} />
      </dl>
      <div className="mt-2 flex min-h-10 flex-wrap items-center justify-between gap-x-3">
        <p className={cx('text-sm', nudge && !start ? 'font-semibold text-forest-800' : 'text-ink-muted')} aria-live="polite">
          {nudge && !start ? (
            <motion.span
              key="nudge"
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: [-6, 4, -2, 0] }}
              transition={{ duration: 0.4 }}
              className="inline-block"
            >
              {t('checkin_first')}
            </motion.span>
          ) : nights ? (
            <span className="inline-flex items-center gap-1.5">
              <Moon aria-hidden className="h-3.5 w-3.5 text-forest-600" />
              <span className="font-medium text-ink">{t('nights', { n: nights })}</span>
            </span>
          ) : start ? (
            t('now_pick', { label: endProp ? endProp.toLowerCase() : t('check_out').toLowerCase() })
          ) : (
            t('none')
          )}
        </p>
        {start && onClear && (
          <Button variant="ghost" onClick={onClear} className="-mr-2 px-3">
            <X aria-hidden /> {t('clear')}
          </Button>
        )}
      </div>
    </div>
  )
}
