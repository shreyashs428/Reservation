import { isSameMonth } from 'date-fns'
import { ArrowRight } from 'lucide-react'
import { iso, nightsBetween } from '../../lib/dates'
import { COMMON, useDates, useT } from '../../lib/i18n'

const STRINGS = {
  en: {
    ...COMMON.en,
    title: 'Next free weekends',
    select: 'Select {from} to {to}, {nights}',
  },
  hi: {
    ...COMMON.hi,
    title: 'अगले खाली वीकेंड',
    select: '{from} से {to} चुनें, {nights}',
  },
  gu: {
    ...COMMON.gu,
    title: 'આગામી ખાલી વીકએન્ડ',
    select: '{from} થી {to} પસંદ કરો, {nights}',
  },
}

/** One-tap selection of the next free weekends. Renders nothing when there are none. */
export default function QuickPicks({ weekends, onPick, className }) {
  const t = useT(STRINGS)
  const { fmt } = useDates()
  if (!weekends?.length) return null
  const label = (start, end) =>
    `${fmt(start, isSameMonth(start, end) ? 'EEE d' : 'EEE d MMM')} – ${fmt(end, 'EEE d MMM')}`
  return (
    <div className={className}>
      <p id="quick-picks-label" className="text-[13px] font-medium text-ink-muted">
        {t('title')}
      </p>
      <ul aria-labelledby="quick-picks-label" className="mt-2 divide-y divide-line overflow-hidden rounded-lg border border-line">
        {weekends.map(({ start, end }) => {
          const nights = t('nights', { n: nightsBetween(start, end) })
          return (
            <li key={iso(start)}>
              <button
                type="button"
                onClick={() => onPick({ start, end })}
                aria-label={t('select', { from: fmt(start, 'EEEE d MMMM'), to: fmt(end, 'EEEE d MMMM'), nights })}
                className="group flex min-h-10 w-full cursor-pointer items-center justify-between gap-3 bg-surface px-3 py-1.5 text-left text-sm transition-colors duration-150 hover:bg-forest-50"
              >
                <span className="font-medium text-ink">{label(start, end)}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 text-[13px] text-ink-subtle group-hover:text-forest-800">
                  {nights}
                  <ArrowRight aria-hidden className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
